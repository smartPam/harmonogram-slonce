"""Jeden harmonogram: pilnuje czasu i przełącza encje tylko przy zmianie."""

from __future__ import annotations

from collections.abc import Callable
from copy import deepcopy
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    ATTR_ENTITY_ID,
    EVENT_CORE_CONFIG_UPDATE,
    SERVICE_TURN_OFF,
    SERVICE_TURN_ON,
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
)
from homeassistant.core import (
    CALLBACK_TYPE,
    Context,
    Event,
    EventStateChangedData,
    HomeAssistant,
    callback,
)
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import (
    async_track_point_in_utc_time,
    async_track_state_change_event,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.util import dt as dt_util

from . import engine
from .const import default_options
from .sun import SunCalc


class ScheduleManager:
    """Stan i zegar jednego harmonogramu."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        """Wczytaj zapisane ustawienia."""
        self.hass = hass
        self.entry = entry
        self.data: dict[str, Any] = default_options() | deepcopy(dict(entry.options))
        self.schedule_on = False
        self.next_change: datetime | None = None
        self.next_on: list[datetime] = []
        self.next_off: list[datetime] = []
        self.on_update: Callable[[], None] | None = None
        self._sun: SunCalc | None = None
        self._sun_key: tuple[Any, ...] | None = None
        self._started = False
        self._timer: CALLBACK_TYPE | None = None
        self._unsub_states: CALLBACK_TYPE | None = None
        self._unsub: list[CALLBACK_TYPE] = []

    @callback
    def async_start(self) -> None:
        """Zacznij działać, gdy Home Assistant jest gotowy."""
        self._calculate(dt_util.utcnow())
        self._unsub = [
            async_at_started(self.hass, self._handle_started),
            self.hass.bus.async_listen(
                EVENT_CORE_CONFIG_UPDATE, self._handle_core_config
            ),
            self.hass.bus.async_listen(
                er.EVENT_ENTITY_REGISTRY_UPDATED, self._handle_registry
            ),
        ]

    @callback
    def async_stop(self) -> None:
        """Zatrzymaj zegar i nasłuch."""
        for unsub in self._unsub:
            unsub()
        self._unsub = []
        if self._timer:
            self._timer()
            self._timer = None
        if self._unsub_states:
            self._unsub_states()
            self._unsub_states = None

    @property
    def target(self) -> str | None:
        """Stan, który harmonogram chce teraz mieć. None: nie steruje."""
        force = self.data["force"]["state"]
        if force != "auto":
            return force
        if not self.data["enabled"]:
            return None
        return STATE_ON if self.schedule_on else STATE_OFF

    # Zmiany z karty

    @callback
    def async_set_enabled(self, enabled: bool, context: Context | None = None) -> None:
        """Włącz lub wyłącz automatykę."""
        self.data["enabled"] = enabled
        self.data["force"] = default_options()["force"]
        self._evaluate(context=context)

    @callback
    def async_change(
        self, changes: dict[str, Any], context: Context | None = None
    ) -> None:
        """Zapisz zmiany z karty i wykonaj to, co z nich wynika."""
        before = set(self.data["entities"])
        for key in ("source", "week", "sun", "entities"):
            if key in changes:
                self.data[key] = deepcopy(changes[key])
        self.data["pending"] = [
            e for e in self.data["pending"] if e in self.data["entities"]
        ]
        force_all = False
        if "force" in changes:
            force = changes["force"]
            mode = force["mode"] if self.data["enabled"] else "hold"
            self.data["force"] = {
                "state": force["state"],
                "mode": mode,
                "until": None,
                "skip": None,
            }
            force_all = True
        elif {"source", "week", "sun"} & changes.keys():
            self.data["force"]["until"] = None  # policz koniec od nowa
        added = [e for e in self.data["entities"] if e not in before]
        if "entities" in changes:
            self._watch_entities()
        self._evaluate(context=context, everything=force_all, added=added)

    # Zegar

    @callback
    def _handle_started(self, _hass: HomeAssistant) -> None:
        self._started = True
        self._watch_entities()
        self._evaluate()

    @callback
    def _handle_core_config(self, _event: Event) -> None:
        self._evaluate()

    @callback
    def _handle_timer(self, now: datetime) -> None:
        self._timer = None
        self._evaluate(now)

    def _sun_calc(self) -> SunCalc:
        """Obliczenia słońca wspólne dla zegara i karty.

        Liczone od nowa tylko po zmianie dnia, ustawień słońca albo położenia.
        """
        config = self.hass.config
        key = (
            dt_util.now().date(),
            tuple(sorted(self.data["sun"].items())),
            config.latitude,
            config.longitude,
            config.elevation,
        )
        if self._sun is None or key != self._sun_key:
            self._sun = SunCalc(self.hass, dict(self.data["sun"]))
            self._sun_key = key
        return self._sun

    def _calculate(self, now: datetime) -> None:
        tz = dt_util.get_default_time_zone()
        today = now.astimezone(tz).date()
        sun = self._sun_calc()
        segments = engine.lit_segments(
            self.data["week"], sun, today, tz, self.data["source"]
        )
        self.schedule_on, self.next_change = engine.state_at(segments, now)
        limit = engine.local_to_utc(today + timedelta(days=9), 0, tz)
        if self.next_change and self.next_change >= limit:
            self.next_change = None
        self.next_on, self.next_off = engine.upcoming(segments, now, limit)

    @callback
    def _evaluate(
        self,
        now: datetime | None = None,
        *,
        context: Context | None = None,
        everything: bool = False,
        added: list[str] | None = None,
    ) -> None:
        """Policz stan. Wyślij polecenie tylko wtedy, gdy coś się zmieniło."""
        now = max(now, dt_util.utcnow()) if now else dt_util.utcnow()
        self._calculate(now)
        force = self.data["force"]
        if force["state"] != "auto" and force["mode"] != "hold":
            self._update_force(force, now)

        if self._started:
            target = self.target
            if target is not None:
                if everything or target != self.data["last_target"]:
                    self._apply(target, self.data["entities"], context)
                elif added:
                    self._apply(target, added, context)
            self.data["last_target"] = target
            if target is None:
                self.data["pending"] = []
            self._schedule(now)
        self._save()

    def _update_force(self, force: dict[str, Any], now: datetime) -> None:
        """Pilnuj końca ręcznego sterowania.

        Włączone ręcznie lampy gasną na końcu świecenia według harmonogramu,
        a wyłączone zapalają się na jego początku.
        """
        until = force["until"] and dt_util.parse_datetime(force["until"])
        skip = force.get("skip") and dt_util.parse_datetime(force["skip"])
        if until and now >= until:
            self.data["force"] = default_options()["force"]
            return
        if skip and now >= skip:  # pominięta zmiana już minęła
            force["mode"], force["skip"] = "change", None
        if until:
            return
        moments = self.next_off if force["state"] == STATE_ON else self.next_on
        if force["mode"] == "next" and len(moments) > 1:
            force["skip"] = moments[0].isoformat()
            force["until"] = moments[1].isoformat()
        elif moments:
            force["mode"], force["skip"] = "change", None
            force["until"] = moments[0].isoformat()

    @callback
    def _schedule(self, now: datetime) -> None:
        if self._timer:
            self._timer()
        # O północy tylko odświeżamy dane słońca. Stan się wtedy nie zmienia,
        # więc żadne polecenie nie wychodzi.
        tomorrow = dt_util.as_local(now).date() + timedelta(days=1)
        moments = [
            engine.local_to_utc(tomorrow, 0, dt_util.get_default_time_zone())
        ]
        if self.next_change:
            moments.append(self.next_change)
        if until := self.data["force"]["until"]:
            moments.append(dt_util.parse_datetime(until))
        self._timer = async_track_point_in_utc_time(
            self.hass, self._handle_timer, min(m for m in moments if m > now)
        )

    # Encje

    @callback
    def _apply(
        self, target: str, entities: list[str], context: Context | None = None
    ) -> None:
        """Przełącz encje, które mają inny stan. Resztę zostaw w spokoju."""
        pending = set(self.data["pending"])
        send = []
        for entity_id in entities:
            state = self.hass.states.get(entity_id)
            if state is None or state.state == STATE_UNAVAILABLE:
                pending.add(entity_id)
                continue
            pending.discard(entity_id)
            if state.state != target:
                send.append(entity_id)
        self.data["pending"] = sorted(pending)
        if send:
            self.hass.async_create_task(
                self.hass.services.async_call(
                    "homeassistant",
                    SERVICE_TURN_ON if target == STATE_ON else SERVICE_TURN_OFF,
                    {ATTR_ENTITY_ID: send},
                    context=context,
                )
            )

    @callback
    def _watch_entities(self) -> None:
        if self._unsub_states:
            self._unsub_states()
            self._unsub_states = None
        if self.data["entities"]:
            self._unsub_states = async_track_state_change_event(
                self.hass, self.data["entities"], self._handle_entity
            )

    @callback
    def _handle_entity(self, event: Event[EventStateChangedData]) -> None:
        """Encja wróciła po przerwie, w której ominęła ją zmiana."""
        new, entity_id = event.data["new_state"], event.data["entity_id"]
        if (
            entity_id not in self.data["pending"]
            or new is None
            or new.state == STATE_UNAVAILABLE
        ):
            return
        if (target := self.target) is not None:
            self._apply(target, [entity_id])
        self._save()

    @callback
    def _handle_registry(
        self, event: Event[er.EventEntityRegistryUpdatedData]
    ) -> None:
        """Zmiana identyfikatora encji w Home Assistant."""
        old = event.data.get("old_entity_id")
        if event.data["action"] != "update" or old not in self.data["entities"]:
            return
        new = event.data["entity_id"]
        for key in ("entities", "pending"):
            self.data[key] = [new if e == old else e for e in self.data[key]]
        self._watch_entities()
        self._save()

    @callback
    def _save(self) -> None:
        if self.data != dict(self.entry.options):
            self.hass.config_entries.async_update_entry(
                self.entry, options=deepcopy(self.data)
            )
        if self.on_update:
            self.on_update()

    def attributes(self) -> dict[str, Any]:
        """Dane dla karty."""
        tz = dt_util.get_default_time_zone()
        today = dt_util.now().date()
        monday = today - timedelta(days=today.weekday())
        sun = self._sun_calc()
        dark = engine.nights(sun, [monday + timedelta(days=i) for i in range(-2, 8)])
        days = []
        for i in range(7):
            day = monday + timedelta(days=i)
            info = sun(day)
            days.append(
                {
                    "rise": engine.minutes_of(info.rise, day, tz),
                    "set": engine.minutes_of(info.set, day, tz),
                    "dark_from": engine.minutes_of(info.dark_from, day, tz),
                    "dark_to": engine.minutes_of(info.dark_to, day, tz),
                    "night": [[0, engine.DAY]]
                    if self.data["source"] == "hours"
                    else engine.night_minutes(dark, day, tz),
                }
            )
        force = self.data["force"]
        return {
            "source": self.data["source"],
            "week": self.data["week"],
            "sun": self.data["sun"],
            "entities": self.data["entities"],
            "force": force,
            "target": self.target,
            "schedule_on": self.schedule_on,
            "next_change": self.next_change and self.next_change.isoformat(),
            "next_on": [m.isoformat() for m in self.next_on],
            "next_off": [m.isoformat() for m in self.next_off],
            "sun_days": days,
        }
