"""Zachowanie harmonogramu na prawdziwym rdzeniu Home Assistant."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import CoreState
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import (
    MockConfigEntry,
    async_fire_time_changed,
)

from custom_components.harmonogram_slonce.const import DOMAIN, default_options

TZ = ZoneInfo("Europe/Warsaw")
SW = "switch.lampy"
NIGHT = {"mode": "time", "rise": 0, "set": 0, "ang_rise": -2.5, "ang_set": -2.5}


def at(text):
    return datetime.fromisoformat(text).replace(tzinfo=TZ)


@pytest.fixture
def calls(hass):
    """Encje reagują na polecenia, a polecenia są zapisywane."""
    log = []

    async def handle(call):
        ids = call.data["entity_id"]
        log.append((dt_util.now().strftime("%a %H:%M"), call.service, sorted(ids)))
        for e in ids:
            hass.states.async_set(e, call.service[5:])

    hass.services.async_register("homeassistant", "turn_on", handle)
    hass.services.async_register("homeassistant", "turn_off", handle)
    return log


async def unload(hass):
    for entry in hass.config_entries.async_entries(DOMAIN):
        await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()


@pytest.fixture
async def start(hass, freezer, hass_ws_client, hass_admin_user, calls):
    await hass.config.async_set_time_zone("Europe/Warsaw")
    hass.config.latitude, hass.config.longitude, hass.config.elevation = 52.23, 21.01, 0

    async def _start(now, week, entities=("light.a", "light.b"), **extra):
        freezer.move_to(at(now))
        for e in entities:
            hass.states.async_set(e, "off")
        entry = MockConfigEntry(
            domain=DOMAIN,
            title="Lampy",
            options=default_options()
            | {"week": week, "entities": list(entities), "sun": NIGHT}
            | extra,
        )
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        refresh = await hass.auth.async_create_refresh_token(hass_admin_user, 'https://example.com/app')

        async def update(**changes):
            client = await hass_ws_client(hass, hass.auth.async_create_access_token(refresh))
            await client.send_json_auto_id(
                {"type": f"{DOMAIN}/update", "entity_id": SW, "changes": changes}
            )
            answer = await client.receive_json()
            await hass.async_block_till_done()
            return answer

        async def go(until, step=1):
            now, end = dt_util.utcnow(), at(until)
            while now < end:
                now = min(now + timedelta(minutes=step), end)
                freezer.move_to(now)
                async_fire_time_changed(hass, now)
                await hass.async_block_till_done()

        return entry, update, go

    yield _start
    await unload(hass)


def every(*ranges):
    return [[list(r) for r in ranges] for _ in range(7)]


async def test_over_midnight_two_commands_only(hass, start, calls):
    """20:00-1:00: o północy nic nie wychodzi."""
    _, _, go = await start("2026-12-30T19:00", every((1200, 60)))
    await go("2026-12-31T19:00")
    assert calls == [
        ("Wed 20:00", "turn_on", ["light.a", "light.b"]),
        ("Thu 01:00", "turn_off", ["light.a", "light.b"]),
    ]


async def test_touching_ranges_do_not_blink(hass, start, calls):
    """Godziny do 24:00 i od 0:00 następnego dnia to jedno świecenie."""
    week = every()
    week[2], week[3] = [[1200, 0]], [[0, 90]]
    _, _, go = await start("2026-12-30T19:00", week)
    await go("2026-12-31T06:00")
    assert [c[:2] for c in calls] == [("Wed 20:00", "turn_on"), ("Thu 01:30", "turn_off")]


async def test_idle_midnights_send_nothing(hass, start, calls):
    _, _, go = await start("2026-12-30T19:00", every())
    await go("2027-01-02T19:00", step=30)
    assert calls == []


async def test_sun_and_hours(hass, start, calls):
    """Zachód 15:32, wschód 7:45: godziny ORAZ słońce."""
    sun = NIGHT | {"set": 15, "rise": -15}
    _, _, go = await start("2026-12-30T04:00", every((330, 510), (900, 1380)), sun=sun)
    await go("2026-12-31T04:00")
    names = [c[:2] for c in calls]
    assert names[0] == ("Wed 05:30", "turn_on")
    assert names[3] == ("Wed 23:00", "turn_off")
    assert "Wed 07:28" <= names[1][0] <= "Wed 07:32"
    assert "Wed 15:45" <= names[2][0] <= "Wed 15:49"


async def test_angle(hass, start, calls):
    sun = NIGHT | {"mode": "angle", "ang_set": -6.0, "ang_rise": -6.0}
    _, _, go = await start("2026-12-30T12:00", every((900, 1380)), sun=sun)
    await go("2026-12-30T17:00")
    assert len(calls) == 1 and "Wed 16:09" <= calls[0][0] <= "Wed 16:15"


async def test_wall_switch_is_respected(hass, start, calls):
    _, _, go = await start("2026-12-30T19:00", every((1200, 1380)))
    await go("2026-12-30T20:30")
    hass.states.async_set("light.a", "off")
    await go("2026-12-30T22:59")
    assert len(calls) == 1
    await go("2026-12-30T23:01")
    assert calls[1:] == [("Wed 23:00", "turn_off", ["light.b"])]


async def test_force_until_change(hass, start, calls):
    _, update, go = await start("2026-12-30T18:00", every((1200, 1380)))
    await update(force={"state": "on"})
    assert calls[-1][1:] == ("turn_on", ["light.a", "light.b"])
    assert hass.states.get(SW).attributes["force"]["state"] == "on"
    await go("2026-12-30T20:01")
    assert len(calls) == 1  # już świecą, nic nie wysyłamy
    until = hass.states.get(SW).attributes["force"]["until"]
    assert dt_util.parse_datetime(until) == at("2026-12-30T23:00")
    await update(force={"state": "off"})
    await go("2026-12-31T19:00", step=5)
    assert [c[1] for c in calls] == ["turn_on", "turn_off"]
    await go("2026-12-31T20:01")
    assert calls[-1][:2] == ("Thu 20:00", "turn_on")


async def test_force_hold_and_back(hass, start, calls):
    _, update, go = await start("2026-12-30T18:00", every((1200, 1380)))
    await update(force={"state": "on", "mode": "hold"})
    await go("2026-12-31T12:00", step=10)
    assert len(calls) == 1
    await update(force={"state": "auto"})
    assert calls[-1][1] == "turn_off" and len(calls) == 2


async def test_edit_applies_only_when_state_changes(hass, start, calls):
    _, update, _ = await start("2026-12-30T21:00", every((1200, 1380)))
    assert len(calls) == 1  # start w trakcie świecenia
    await update(week=every((1200, 1320)))
    assert len(calls) == 1
    await update(week=every((1320, 1380)))
    assert calls[1][1] == "turn_off"


async def test_added_entity_only(hass, start, calls):
    _, update, _ = await start("2026-12-30T21:00", every((1200, 1380)))
    hass.states.async_set("light.a", "off")
    hass.states.async_set("switch.c", "off")
    await update(entities=["light.a", "light.b", "switch.c"])
    assert calls[1:] == [("Wed 21:00", "turn_on", ["switch.c"])]


async def test_disabled(hass, start, calls):
    _, update, go = await start("2026-12-30T19:00", every((1200, 1380)))
    await hass.services.async_call("switch", "turn_off", {"entity_id": SW}, blocking=True)
    await go("2026-12-30T21:00", step=5)
    assert calls == []
    await hass.services.async_call("switch", "turn_on", {"entity_id": SW}, blocking=True)
    await hass.async_block_till_done()
    assert len(calls) == 1


async def test_unavailable_catches_up_once(hass, start, calls):
    _, _, go = await start("2026-12-30T19:00", every((1200, 1380)))
    hass.states.async_set("light.a", "unavailable")
    await go("2026-12-30T20:05")
    assert calls == [("Wed 20:00", "turn_on", ["light.b"])]
    hass.states.async_set("light.a", "off")
    await hass.async_block_till_done()
    assert calls[1:] == [("Wed 20:05", "turn_on", ["light.a"])]
    # krótka przerwa bez zmiany w harmonogramie nie zapala zgaszonej lampy
    for state in ("off", "unavailable", "off"):
        hass.states.async_set("light.a", state)
    await hass.async_block_till_done()
    assert len(calls) == 2


async def test_restart(hass, start, calls, freezer):
    entry, _, go = await start("2026-12-30T19:00", every((1200, 1380)))
    await go("2026-12-30T20:30")
    hass.states.async_set("light.a", "off")
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert len(calls) == 1  # bez pominiętej zmiany nic nie wysyłamy
    assert await hass.config_entries.async_unload(entry.entry_id)
    freezer.move_to(at("2026-12-30T23:30"))
    hass.set_state(CoreState.starting)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert len(calls) == 1
    hass.set_state(CoreState.running)
    hass.bus.async_fire("homeassistant_started")
    await hass.async_block_till_done()
    assert calls[1:] == [("Wed 23:30", "turn_off", ["light.b"])]


@pytest.mark.parametrize(("day", "before"), [("2027-03-27", 9), ("2027-10-30", 11)])
async def test_clock_change(hass, start, calls, day, before):
    """Zmiana czasu: godziny są zegarowe, a przedział trwa dalej."""
    _, _, go = await start(f"{day}T20:00", every((1260, 360)))
    nxt = (datetime.fromisoformat(day) + timedelta(days=1)).date()
    await go(f"{nxt}T07:00")
    first, last = calls
    assert (first[0][4:], first[1]) == ("21:00", "turn_on")
    assert last[1] == "turn_off" and last[0][4:] <= "06:00"


async def test_bad_data_is_rejected(hass, start, calls):
    _, update, _ = await start("2026-12-30T19:00", every())
    assert not (await update(week=[[]]))["success"]
    assert not (await update(entities=["lock.dom"]))["success"]
    assert not (await update(week=every((0, 1440))))["success"]
    assert (await update(week=every((0, 1439))))["success"]


async def test_attributes_for_card(hass, start, calls):
    _, _, _ = await start("2026-12-30T19:00", every((1200, 60)))
    a = hass.states.get(SW).attributes
    assert len(a["sun_days"]) == 7
    wed = a["sun_days"][2]
    assert 463 <= wed["rise"] <= 467 and 929 <= wed["set"] <= 934
    assert wed["night"] == [[0, wed["dark_to"]], [wed["dark_from"], 1440]]
    assert a["target"] == "off" and a["next_change"].startswith("2026-12-30T19:00")


@pytest.mark.parametrize('expected_lingering_timers', [True])
async def test_flow_copies_helper(hass, calls):
    assert await async_setup_component(
        hass,
        "schedule",
        {"schedule": {"stare": {"name": "Stare", "wednesday": [{"from": "05:30", "to": "07:30"}, {"from": "20:00", "to": "24:00"}]}}},
    )
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    done = await hass.config_entries.flow.async_configure(
        flow["flow_id"], {"name": "Lampy", "copy_from": "schedule.stare"}
    )
    assert done["type"] == "create_entry"
    assert done["options"]["week"][2] == [[330, 450], [1200, 0]]
    await hass.async_block_till_done()
    assert hass.states.get(SW).state == "on"
    await unload(hass)


async def test_sun_is_reused_until_something_changes(hass, start, calls, freezer):
    from unittest.mock import patch

    from custom_components.harmonogram_slonce.sun import SunCalc

    await start("2026-12-30 12:00", every([1200, 60]))
    manager = hass.config_entries.async_entries("harmonogram_slonce")[0].runtime_data
    before = manager.attributes()["sun_days"]
    with patch.object(SunCalc, "_compute", side_effect=AssertionError("liczy ponownie")):
        assert manager.attributes()["sun_days"] == before

    manager.async_change({"sun": manager.data["sun"] | {"set": 45}})
    moved = manager.attributes()["sun_days"]
    assert moved[2]["dark_from"] != before[2]["dark_from"]

    await hass.config.async_update(latitude=40.0)
    await hass.async_block_till_done()
    assert manager.attributes()["sun_days"][2]["set"] != moved[2]["set"]

    freezer.move_to("2027-01-06 12:00:00+01:00")
    assert manager.attributes()["sun_days"] != moved


async def test_hours_only_ignores_sun(hass, start, calls):
    _, _, go = await start("2026-12-30T09:00", every((600, 720)), source="hours")
    await go("2026-12-31T09:00")
    assert [c[:2] for c in calls] == [("Wed 10:00", "turn_on"), ("Wed 12:00", "turn_off")]
    days = hass.states.get(SW).attributes["sun_days"]
    assert all(d["night"] == [[0, 1440]] for d in days)


async def test_sun_only_ignores_hours(hass, start, calls):
    """Świeci od zachodu do wschodu, także przez północ i bez godzin."""
    _, _, go = await start("2026-12-30T12:00", every(), source="sun")
    await go("2026-12-31T12:00")
    assert [c[1] for c in calls] == ["turn_on", "turn_off"]
    assert "Wed 15:30" <= calls[0][0] <= "Wed 15:35"
    assert "Thu 07:42" <= calls[1][0] <= "Thu 07:47"


async def test_change_source(hass, start, calls):
    """O 17:00 jest ciemno, a godziny są dopiero od 20:00."""
    _, update, _ = await start("2026-12-30T17:00", every((1200, 1320)))
    assert calls == []
    assert (await update(source="hours"))["success"]
    assert calls == []
    assert (await update(source="sun"))["success"]
    assert [c[1] for c in calls] == ["turn_on"]
    assert (await update(source="both"))["success"]
    assert [c[1] for c in calls] == ["turn_on", "turn_off"]
    assert not (await update(source="inne"))["success"]


async def test_old_settings_keep_both(hass, start, calls):
    """Harmonogram zapisany przed dodaniem trybów działa jak dotąd."""
    entry, _, _ = await start("2026-12-30T12:00", every((600, 780)))
    options = {k: v for k, v in entry.options.items() if k != "source"}
    hass.config_entries.async_update_entry(entry, options=options)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get(SW).attributes["source"] == "both"
    assert calls == []


PARTY = every((330, 450), (900, 0))  # 5:30–7:30 i 15:00–24:00


async def test_party_until_next_zone_ends(hass, start, calls):
    """Impreza: lampy nie gasną o północy, tylko na końcu porannej strefy."""
    _, update, go = await start("2026-12-30T20:41", PARTY, source="hours")
    assert [c[1] for c in calls] == ["turn_on"]
    await update(force={"state": "on", "mode": "next"})
    await go("2026-12-31T00:30")
    force = hass.states.get(SW).attributes["force"]
    assert force["mode"] == "change" and force["skip"] is None
    assert dt_util.parse_datetime(force["until"]) == at("2026-12-31T07:30")
    await go("2026-12-31T16:00")
    assert [c[:2] for c in calls[1:]] == [("Thu 07:30", "turn_off"), ("Thu 15:00", "turn_on")]
    assert hass.states.get(SW).attributes["force"]["state"] == "auto"


async def test_party_survives_edit_and_restart_after_midnight(hass, start, calls):
    entry, update, go = await start("2026-12-30T20:41", PARTY, source="hours")
    await update(force={"state": "on", "mode": "next"})
    await go("2026-12-31T02:00")
    week = every((330, 480), (900, 0))
    await update(week=week)
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    await go("2026-12-31T09:00")
    assert [c[:2] for c in calls[1:]] == [("Thu 08:00", "turn_off")]


async def test_edit_before_skipped_change(hass, start, calls):
    _, update, go = await start("2026-12-30T20:41", PARTY, source="hours")
    await update(force={"state": "on", "mode": "next"})
    await update(week=every((330, 480), (900, 1410)))
    await go("2026-12-31T09:00")
    assert [c[:2] for c in calls[1:]] == [("Thu 08:00", "turn_off")]


async def test_skip_next_zone(hass, start, calls):
    """Wyłączone ręcznie w przerwie: pomiń poranną strefę."""
    _, update, go = await start("2026-12-30T12:00", PARTY, source="hours")
    await go("2026-12-31T01:00")
    calls.clear()
    await update(force={"state": "off", "mode": "next"})
    await go("2026-12-31T16:00")
    assert [c[:2] for c in calls] == [("Thu 15:00", "turn_on")]


async def test_always_on_has_no_false_end(hass, start, calls):
    await start("2026-12-30T12:00", every((0, 720), (720, 0)), source="hours")
    state = hass.states.get(SW).attributes
    assert state["next_change"] is None and state["next_off"] == []
