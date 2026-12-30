"""Dodawanie harmonogramu w ustawieniach."""

from datetime import time
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult
from homeassistant.const import ATTR_ENTITY_ID
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import selector

from .const import DOMAIN, WEEKDAYS, default_options


def _minute(value: time | str) -> int:
    parts = str(value).split(":")
    if parts[:2] == ["23", "59"] and parts[-1].startswith("59"):
        return 0  # pomocnik zapisuje tak północ (24:00)
    return (int(parts[0]) * 60 + int(parts[1])) % 1440


async def copy_hours(hass: HomeAssistant, entity_id: str) -> list[list[list[int]]]:
    """Godziny z wbudowanego pomocnika Harmonogram. Pomocnik się nie zmienia."""
    response = await hass.services.async_call(
        "schedule",
        "get_schedule",
        {ATTR_ENTITY_ID: entity_id},
        blocking=True,
        return_response=True,
    )
    days: Any = (response or {})[entity_id]
    return [
        [[_minute(b["from"]), _minute(b["to"])] for b in days.get(day, [])][:12]
        for day in WEEKDAYS
    ]


class HarmonogramConfigFlow(ConfigFlow, domain=DOMAIN):
    """Pyta tylko o nazwę i, jeśli trzeba, o pomocnik do skopiowania."""

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Jedyny krok."""
        errors = {}
        if user_input is not None:
            options = default_options()
            try:
                if source := user_input.get("copy_from"):
                    options["week"] = await copy_hours(self.hass, source)
            except (HomeAssistantError, KeyError, ValueError):
                errors["copy_from"] = "copy_failed"
            else:
                return self.async_create_entry(
                    title=user_input["name"], data={}, options=options
                )
        schema = vol.Schema(
            {
                vol.Required("name"): selector.TextSelector(),
                vol.Optional("copy_from"): selector.EntitySelector(
                    selector.EntitySelectorConfig(domain="schedule")
                ),
            }
        )
        return self.async_show_form(
            step_id="user",
            data_schema=self.add_suggested_values_to_schema(schema, user_input or {}),
            errors=errors,
        )
