<img src="custom_components/harmonogram_slonce/brand/icon.png" width="96" alt="">

# Schedule with sun

[Polski](README.md) | **English**

A Home Assistant integration with its own card. One card instead of a chain of schedule, helper and automation.

- any hours for each day of the week, also past midnight,
- three modes: schedule and sun, schedule only or sun only,
- sun condition: an offset in minutes or an angle in degrees,
- manual control until the next change or until cancelled,
- entities picked on the card: `light`, `switch`, `fan`, `input_boolean`, `group`.

## Installation

**With HACS:** add this repository in **⋮ → Custom repositories** as an "Integration", download it and restart Home Assistant. In HACS it is listed as "Harmonogram ze słońcem".

**Manually:** copy the `custom_components/harmonogram_slonce` folder to `config/custom_components/` and restart Home Assistant.

Then:

1. **Settings → Devices & services → Add integration → Schedule with sun.** Enter a name. You can copy the hours from a Schedule helper. The helper itself does not change.
2. Refresh the browser, choose **Add card → Schedule with sun** on a dashboard and add the entities on the card.

You do not need to add the card to resources. To create another schedule, add the integration again.

## Language

Polish and English. The card uses the language from the user's Home Assistant profile, and English for any other language. Card texts: `karta/src/i18n.js`, integration texts: `custom_components/harmonogram_slonce/translations/`.

## When commands are sent

Only on a change: when a lit period starts or ends, when an edit on the card changes the current state, and on manual control. Entities already in the right state are skipped. Nothing is sent at midnight.

An entity that is unavailable during a change gets the command once, when it comes back. The same applies after a Home Assistant restart: a command is sent only if a change was missed in the meantime.

## Development

Tests: `pytest` with the `pytest-homeassistant-custom-component` package. Card: `cd karta && npm install && sh build.sh`.
