"""Słońce dla położenia ustawionego w Home Assistant."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.sun import get_astral_event_date

from .engine import SunDay


class SunCalc:
    """Liczy wschód, zachód i granice ciemności, z pamięcią podręczną."""

    def __init__(self, hass: HomeAssistant, settings: dict[str, Any]) -> None:
        """Zapamiętaj ustawienia słońca."""
        from astral import Observer  # noqa: PLC0415

        self._hass = hass
        self._settings = settings
        self._observer = Observer(
            hass.config.latitude, hass.config.longitude, hass.config.elevation
        )
        self._days: dict[date, SunDay] = {}

    def __call__(self, day: date) -> SunDay:
        """Słońce w podanym dniu."""
        if day not in self._days:
            self._days[day] = self._compute(day)
        return self._days[day]

    def _elevation(self, moment: datetime) -> float:
        from astral.sun import elevation  # noqa: PLC0415

        return elevation(self._observer, moment)

    def _crossing(self, noon: datetime, hours: int, angle: float) -> datetime | None:
        """Kiedy słońce mija kąt między południem a północą słoneczną."""
        high, low = noon, noon + timedelta(hours=hours)
        if self._elevation(high) <= angle:
            return noon  # słońce cały dzień poniżej kąta
        if self._elevation(low) > angle:
            return None  # słońce całą noc powyżej kąta
        while abs(high - low) > timedelta(seconds=5):
            middle = high + (low - high) / 2
            if self._elevation(middle) > angle:
                high = middle
            else:
                low = middle
        return low

    def _compute(self, day: date) -> SunDay:
        hass, conf = self._hass, self._settings
        noon = get_astral_event_date(hass, "noon", day)
        if noon is None:
            noon = datetime(day.year, day.month, day.day, 12, tzinfo=UTC)
        noon = noon.astimezone(UTC)
        rise = get_astral_event_date(hass, "sunrise", day)
        sunset = get_astral_event_date(hass, "sunset", day)
        if conf["mode"] == "angle":
            dark_from = self._crossing(noon, 12, conf["ang_set"])
            dark_to = self._crossing(noon, -12, conf["ang_rise"])
        elif rise and sunset:
            dark_from = sunset + timedelta(minutes=conf["set"])
            dark_to = rise + timedelta(minutes=conf["rise"])
        else:  # dzień lub noc polarna
            dark_from = self._crossing(noon, 12, -0.833)
            dark_to = self._crossing(noon, -12, -0.833)
        return SunDay(
            noon,
            rise,
            sunset,
            dark_from and dark_from.astimezone(UTC),
            dark_to and dark_to.astimezone(UTC),
        )
