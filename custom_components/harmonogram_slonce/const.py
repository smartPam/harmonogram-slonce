"""Stałe integracji Harmonogram ze słońcem."""

from typing import Any

DOMAIN = "harmonogram_slonce"
VERSION = "0.6.0"
FRONTEND_URL = f"/{DOMAIN}"

ALLOWED_DOMAINS = ("light", "switch", "fan", "input_boolean", "group")

WEEKDAYS = (
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
)


def default_options() -> dict[str, Any]:
    """Ustawienia nowego harmonogramu."""
    return {
        "enabled": True,
        # both: godziny ORAZ słońce, hours: tylko godziny, sun: tylko słońce
        "source": "both",
        "week": [[] for _ in WEEKDAYS],
        "sun": {
            "mode": "time",
            "rise": -15,
            "set": 15,
            "ang_rise": -2.5,
            "ang_set": -2.5,
        },
        "entities": [],
        # change: do najbliższego końca (początku) świecenia, next: do następnego,
        # hold: do odwołania. „skip” to pominięta zmiana w trybie next.
        "force": {"state": "auto", "mode": "change", "until": None, "skip": None},
        "last_target": None,
        "pending": [],
    }
