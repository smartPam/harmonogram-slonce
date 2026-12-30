"""Przełącznik automatyki, z którego korzysta karta."""

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import MATCH_ALL
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .manager import ScheduleManager


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry[ScheduleManager],
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Dodaj przełącznik harmonogramu."""
    async_add_entities([ScheduleSwitch(entry.runtime_data)])


class ScheduleSwitch(SwitchEntity):
    """Włącza i wyłącza automatykę harmonogramu."""

    _attr_icon = "mdi:calendar-clock"
    _attr_should_poll = False
    _unrecorded_attributes = frozenset({MATCH_ALL})

    def __init__(self, manager: ScheduleManager) -> None:
        """Podłącz do harmonogramu."""
        self._manager = manager
        self._attr_name = manager.entry.title
        self._attr_unique_id = manager.entry.entry_id

    async def async_added_to_hass(self) -> None:
        """Odświeżaj stan, gdy harmonogram się zmienia."""
        self._manager.on_update = self.async_write_ha_state

    async def async_will_remove_from_hass(self) -> None:
        """Przestań odświeżać."""
        self._manager.on_update = None

    @property
    def is_on(self) -> bool:
        """Czy automatyka jest włączona."""
        return self._manager.data["enabled"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Dane dla karty."""
        return self._manager.attributes()

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Włącz automatykę."""
        self._manager.async_set_enabled(True, self._context)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Wyłącz automatykę."""
        self._manager.async_set_enabled(False, self._context)
