<img src="custom_components/harmonogram_slonce/brand/icon.png" width="96" alt="">

# Schedule with sun

[Polski](README.md) | **English**

A light schedule for Home Assistant in one card: hours for each day of the week, sunrise and sunset, manual control and the list of lights. No extra helpers or automations.

<img src="docs/karta-en.png" width="360" alt="Card with the week chart, hours and sun settings">

## Features

- **Three modes:** schedule and sun, schedule only or sun only.
- **Hours:** up to 12 ranges for each day of the week, also past midnight.
- **Sun:** an offset in minutes or an angle in degrees, separate for sunset and sunrise.
- **Manual control:** until this range ends, until the next one ends or until cancelled.
- **Lights picked on the card:** `light`, `switch`, `fan`, `input_boolean` and `group` entities.
- **Commands only on a change:** nothing is repeated, not even at midnight.
- **Look:** your own name, icon and bar colour, light and dark themes, phone and desktop.

## Installation

Home Assistant 2025.4 or newer is required.

### With HACS

1. In HACS open **⋮ → Custom repositories**.
2. Paste `https://github.com/smartPam/harmonogram-slonce`, choose the type **Integration** and click **Add**.
3. Find **Harmonogram ze słońcem** on the list and download it.
4. Restart Home Assistant.

### Manually

Copy the `custom_components/harmonogram_slonce` folder to `config/custom_components/` and restart Home Assistant.

## Your first schedule

1. Open **Settings → Devices & services → Add integration** and choose **Schedule with sun**.
2. Enter a name, for example "Garden lights". If you already have a Schedule helper, you can copy its hours. The helper does not change.
3. Refresh the page in the browser (Ctrl+F5).
4. On a dashboard choose **Edit → Add card → Schedule with sun**, pick the schedule and save.
5. On the card expand **Controlled entities**, click **Add entity** and pick the lights.

You do not need to add the card to resources. To create another schedule, add the integration again.

> The schedule starts controlling a light as soon as you add it. Turn off other automations for the same lights first, so that they do not switch against each other.

## Using the card

### Mode

The selector at the top decides what controls the lights. The card hides whatever does not apply in the chosen mode. Hidden settings are kept.

| Mode | When the lights are on |
|---|---|
| **Schedule and sun** | during the set hours, but only when it is dark |
| **Schedule** | during the set hours, whatever the sun does |
| **Sun** | all night, from sunset to sunrise |

| Schedule | Sun |
|---|---|
| <img src="docs/godziny-en.png" width="300" alt="Card in Schedule mode"> | <img src="docs/slonce-en.png" width="300" alt="Card in Sun mode"> |

### Hours

- Click a day on the chart. Then drag the **< >** lines or pick the hours in the fields below the chart.
- **Add hours** creates another range, **×** removes it. You can undo a removal right away.
- **Copy to other days** copies the hours of the chosen day to the days you select.
- If the off time is earlier than the on time, the lights turn off the next day. A 20:00–01:00 range set on Friday ends on Saturday at 01:00.

A yellow bar means the lights are on. A dimmed bar means set hours when it is still light, so the lights stay off. The red line is now.

### Sun

The sun settings are shared by the whole week. Sunrise and sunset are calculated separately for each day, for the location set in Home Assistant.

- **Time:** an offset from −120 to +120 minutes. `+15 min` at sunset is 15 minutes after sunset, `−15 min` at sunrise is 15 minutes before sunrise.
- **Angle °:** the height of the sun from −12° to +12°. 0° is roughly the horizon and negative values mean the sun is below it. An angle follows the actual darkness better, because twilight lasts longer in some seasons than in others.

The arc at the top shows the sun by day and the moon by night, with the time left until sunset or sunrise.

### Manual control

- **On** and **Off** switch all lights of the schedule.
- After the click you choose how long it should last. The card offers times from the schedule, for example **Until 00:00**, **Until 07:30** or **Until cancelled**, which means until you choose **Auto**.
- **A party until morning:** the lights should turn off at 00:00, but you want them to stay on. Click **On** and the second time, for example **Until 07:30**. The lights skip the midnight switch-off and turn off when the next range ends.
- **Skipping a range:** when the lights are off, click **Off** and the second time. The next range is skipped.
- After that the schedule takes over again by itself.
- You can also use a normal switch. The schedule does not undo it and acts only at its next change.

### Turning off and collapsing

The toggle in the top right corner turns the automation on and off. The lights stay as they were and the card collapses to its header. The arrow next to it collapses and expands the card at any time.

## Name, icon and colour

Edit the dashboard and open the card settings. You can change the name, the **icon** and the bar colour there. The default icon is a light bulb.

The same in YAML:

```yaml
type: custom:harmonogram-card
entity: switch.garden_lights
name: Garden lights
icon: mdi:outdoor-lamp
color: [255, 201, 51]
```

| Option | Description |
|---|---|
| `entity` | the switch of the schedule, required |
| `name` | name on the card, by default the name of the schedule |
| `icon` | icon on the card, by default `mdi:lightbulb` |
| `color` | bar colour as `[R, G, B]`, by default yellow |

## Using it in automations

Each schedule is a `switch` entity. You can turn it on and off like any other, for example to pause the schedule during a party:

```yaml
action: switch.turn_off
target:
  entity_id: switch.garden_lights
```

## When commands are sent

Only on a change: when a lit period starts or ends, when an edit on the card changes the current state, and on manual control. Entities already in the right state are skipped. Nothing is sent at midnight.

An entity that is unavailable during a change gets the command once, when it comes back. The same applies after a Home Assistant restart: a command is sent only if a change was missed in the meantime.

## Updating and removing

**Updating:** open the add-on in HACS, choose **⋮ → Redownload**, restart Home Assistant and refresh the page (Ctrl+F5). Your settings are kept.

**Removing:** remove the card from the dashboard, then the integration in **Devices & services**, and finally the download in HACS. Removing the integration deletes its hours and settings.

## Troubleshooting

- **The card is not on the list or looks outdated:** refresh the page with Ctrl+F5, or close and reopen the mobile app. Also check that Home Assistant was restarted after the installation.
- **The integration is not on the list:** restart Home Assistant and refresh the page.
- **The lights do not turn on:** check the mode and whether the bar is dimmed. If it is, it is still light at that time.
- **The lights switch at unexpected times:** check whether another automation or a second schedule controls them.
- **The icon is missing in HACS:** HACS does not show icons shipped with an integration yet. Home Assistant 2026.3 and newer shows the icon next to the integration.

Report other problems in [Issues](https://github.com/smartPam/harmonogram-slonce/issues). Include the version of the integration and of Home Assistant.

## Language

Polish and English, following the language of the user's Home Assistant profile. The card is shown in English for any other language.

## Development

- Tests: `pytest` with the `pytest-homeassistant-custom-component` package.
- Card: `cd karta && npm install && sh build.sh`.
- Card texts: `karta/src/i18n.js`, integration texts: `custom_components/harmonogram_slonce/translations/`.
