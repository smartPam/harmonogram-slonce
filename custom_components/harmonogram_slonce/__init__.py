"""Harmonogram ze słońcem: jedna karta zamiast łańcucha pomocników."""

from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.typing import ConfigType

from .const import ALLOWED_DOMAINS, FRONTEND_URL, DOMAIN, VERSION
from .manager import ScheduleManager

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

MINUTE = vol.All(int, vol.Range(min=0, max=1439))
OFFSET = vol.All(int, vol.Range(min=-120, max=120))
ANGLE = vol.All(vol.Coerce(float), vol.Range(min=-12, max=12))
CHANGES = {
    vol.Optional("week"): vol.All(
        [vol.All([vol.All([MINUTE], vol.Length(min=2, max=2))], vol.Length(max=12))],
        vol.Length(min=7, max=7),
    ),
    vol.Optional("source"): vol.In(["both", "hours", "sun"]),
    vol.Optional("sun"): {
        vol.Required("mode"): vol.In(["time", "angle"]),
        vol.Required("rise"): OFFSET,
        vol.Required("set"): OFFSET,
        vol.Required("ang_rise"): ANGLE,
        vol.Required("ang_set"): ANGLE,
    },
    vol.Optional("entities"): vol.All(
        [cv.entity_domain(ALLOWED_DOMAINS)], vol.Unique(), vol.Length(max=100)
    ),
    vol.Optional("force"): {
        vol.Required("state"): vol.In(["auto", "on", "off"]),
        vol.Optional("mode", default="change"): vol.In(["change", "next", "hold"]),
    },
}


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Udostępnij kartę i polecenie zapisu."""
    path = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(FRONTEND_URL, str(path), True)]
    )
    add_extra_js_url(hass, f"{FRONTEND_URL}/harmonogram-card.js?v={VERSION}")
    websocket_api.async_register_command(hass, websocket_update)
    return True


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry[ScheduleManager]
) -> bool:
    """Uruchom harmonogram."""
    manager = entry.runtime_data = ScheduleManager(hass, entry)
    manager.async_start()
    entry.async_on_unload(manager.async_stop)
    await hass.config_entries.async_forward_entry_setups(entry, [Platform.SWITCH])
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: ConfigEntry[ScheduleManager]
) -> bool:
    """Zatrzymaj harmonogram."""
    return await hass.config_entries.async_unload_platforms(entry, [Platform.SWITCH])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/update",
        vol.Required("entity_id"): cv.entity_id,
        vol.Required("changes"): CHANGES,
    }
)
@callback
def websocket_update(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Zapisz zmiany z karty."""
    entity_id = msg["entity_id"]
    if not connection.user.permissions.check_entity(entity_id, POLICY_CONTROL):
        connection.send_error(msg["id"], "unauthorized", "Unauthorized")
        return
    registered = er.async_get(hass).async_get(entity_id)
    entry = (
        hass.config_entries.async_get_entry(registered.config_entry_id)
        if registered and registered.platform == DOMAIN and registered.config_entry_id
        else None
    )
    if entry is None or entry.state is not ConfigEntryState.LOADED:
        connection.send_error(msg["id"], "not_found", "Schedule not found")
        return
    entry.runtime_data.async_change(msg["changes"], connection.context(msg))
    connection.send_result(msg["id"])
