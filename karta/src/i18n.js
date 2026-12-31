// Teksty karty / Card texts. Język z profilu użytkownika; poza polskim angielski.
const few = (n) => n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);

const pl = {
  code: 'pl', comma: ',',
  short: ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'],
  full: ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'],
  cardName: 'Harmonogram ze słońcem', cardInfo: 'Godziny, słońce, sterowanie ręczne i encje w jednym oknie.',
  modes: { both: 'Harmonogram i słońce', hours: 'Harmonogram', sun: 'Słońce' }, modeLabel: 'Co steruje lampami',
  schedule: 'Harmonogram', name: 'Nazwa (opcjonalnie)', icon: 'Ikona (opcjonalnie)', color: 'Kolor pasków',
  and: ' i ', litAt: 'Świecą ', neverLit: 'Lampy się nie zapalą', tomorrow: 'jutro',
  now: 'przed chwilą', minutes: (n) => n + ' min temu', hours: (n) => n + ' godz. temu', days: (n) => (n === 1 ? 'wczoraj' : n + ' dni temu'),
  chosen: (n) => n + (n === 1 ? ' wybrana' : few(n) ? ' wybrane' : ' wybranych'),
  saveError: 'Nie udało się zapisać: ', noConnection: 'brak połączenia', missing: (id) => 'Harmonogram „' + id + '” nie jest dostępny.',
  choose: 'Wybierz harmonogram w ustawieniach karty. Nowy dodasz w Ustawienia → Urządzenia oraz usługi → Dodaj integrację → Harmonogram ze słońcem.',
  undo: 'Cofnij', addEntities: 'Dodaj encje, którymi ma sterować', automation: 'Automatyka', automationOff: 'Automatyka wyłączona', unfold: 'Rozwiń', fold: 'Zwiń',
  forced: (on, until) => (on ? 'Włączone' : 'Wyłączone') + ' ręcznie do ' + (until || 'odwołania'),
  willGoOff: 'Świecą, zgasną ', alwaysOn: 'Świecą cały czas', offNow: 'Zgaszone ręcznie', manuallyOff: 'Zgaszone ręcznie, zmiana ', willLight: 'Zapalą się ', nothingPlanned: 'Brak zaplanowanego świecenia', at: 'o ',
  sunrise: 'Wschód', sunset: 'Zachód', toSunset: 'do zachodu ', toSunrise: 'do wschodu ', sunNow: 'Słońce teraz',
  legendLit: 'świecą', legendDim: 'jasno, nie świecą', legendNow: 'teraz', hint: 'Dotknij dnia, a potem przesuń linie < > albo wybierz godziny w polach.',
  onAt: 'Włącz o', offAt: 'Wyłącz o', on: 'Włącz', off: 'Wyłącz', hour: 'godzina', minute: 'minuty', to: 'do',
  sameHours: 'Ustaw różne godziny włączenia i wyłączenia.', bright: 'Jest wtedy jasno, więc lampy się nie zapalą.', nextDay: 'Wyłączy się następnego dnia.',
  removeHours: 'Usuń godziny', removedHours: 'Usunięto godziny', addHours: 'Dodaj godziny', copyDays: 'Kopiuj na inne dni', selectAll: 'Zaznacz wszystkie', copy: 'Kopiuj', copied: 'Skopiowano godziny',
  manual: 'Sterowanie ręczne', auto: 'Automat', noteAuto: 'Lampy przełączają się same.', noteDisabled: 'Automatyka jest wyłączona.', noteHold: 'Tak zostanie, aż wybierzesz Automat.', noteUntil: (on, time) => (on ? 'Zgasną' : 'Zapalą się') + ' o ' + time + ' i znów będą przełączać się same.',
  until: 'Do ', untilCancelled: 'Do odwołania',
  sunTitle: 'Słońce, wspólne dla\u00a0tygodnia', time: 'Czas', angle: 'Kąt °', onFrom: 'Włącz od', offBy: 'Wyłącz do', noSun: 'brak wschodu i zachodu',
  setWords: ['po zachodzie', 'przed zachodem', 'o zachodzie'], riseWords: ['po wschodzie', 'przed wschodem', 'o wschodzie'], less: 'mniej', more: 'więcej',
  entities: 'Sterowane encje', unavailable: 'niedostępna', remove: 'Usuń z harmonogramu: ', removed: 'Usunięto: ', closeList: 'Zamknij listę', addEntity: 'Dodaj encję',
  search: 'Szukaj encji', noneFound: 'Brak pasujących encji.', narrow: 'Wpisz nazwę, żeby zawęzić listę.',
};

const en = {
  code: 'en', comma: '.',
  short: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
  full: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  cardName: 'Schedule with sun', cardInfo: 'Hours, sun, manual control and entities in one window.',
  modes: { both: 'Schedule and sun', hours: 'Schedule', sun: 'Sun' }, modeLabel: 'What controls the lights',
  schedule: 'Schedule', name: 'Name (optional)', icon: 'Icon (optional)', color: 'Bar colour',
  and: ' and ', litAt: 'On ', neverLit: 'The lights stay off', tomorrow: 'tomorrow',
  now: 'just now', minutes: (n) => n + ' min ago', hours: (n) => n + ' h ago', days: (n) => (n === 1 ? 'yesterday' : n + ' days ago'),
  chosen: (n) => n + ' selected',
  saveError: 'Could not save: ', noConnection: 'no connection', missing: (id) => 'Schedule “' + id + '” is not available.',
  choose: 'Choose a schedule in the card settings. Add a new one in Settings → Devices & services → Add integration → Schedule with sun.',
  undo: 'Undo', addEntities: 'Add the entities to control', automation: 'Automation', automationOff: 'Automation is off', unfold: 'Expand', fold: 'Collapse',
  forced: (on, until) => 'Turned ' + (on ? 'on' : 'off') + ' manually until ' + (until || 'cancelled'),
  willGoOff: 'On, turning off ', alwaysOn: 'Always on', offNow: 'Turned off manually', manuallyOff: 'Turned off manually, next change ', willLight: 'Turning on ', nothingPlanned: 'Nothing scheduled', at: 'at ',
  sunrise: 'Sunrise', sunset: 'Sunset', toSunset: 'sunset in ', toSunrise: 'sunrise in ', sunNow: 'Sun now',
  legendLit: 'on', legendDim: 'daylight, stays off', legendNow: 'now', hint: 'Tap a day, then drag the < > lines or pick the hours in the fields.',
  onAt: 'Turn on at', offAt: 'Turn off at', on: 'On', off: 'Off', hour: 'hour', minute: 'minutes', to: 'to',
  sameHours: 'Set different on and off times.', bright: 'It is light then, so the lights stay off.', nextDay: 'Turns off the next day.',
  removeHours: 'Remove hours', removedHours: 'Hours removed', addHours: 'Add hours', copyDays: 'Copy to other days', selectAll: 'Select all', copy: 'Copy', copied: 'Hours copied',
  manual: 'Manual control', auto: 'Auto', noteAuto: 'The lights switch by themselves.', noteDisabled: 'Automation is off.', noteHold: 'Stays like this until you choose Auto.', noteUntil: (on, time) => 'They turn ' + (on ? 'off' : 'on') + ' at ' + time + ' and then switch by themselves again.',
  until: 'Until ', untilCancelled: 'Until cancelled',
  sunTitle: 'Sun, shared by the\u00a0week', time: 'Time', angle: 'Angle °', onFrom: 'On from', offBy: 'Off by', noSun: 'no sunrise or sunset',
  setWords: ['after sunset', 'before sunset', 'at sunset'], riseWords: ['after sunrise', 'before sunrise', 'at sunrise'], less: 'less', more: 'more',
  entities: 'Controlled entities', unavailable: 'unavailable', remove: 'Remove from schedule: ', removed: 'Removed: ', closeList: 'Close list', addEntity: 'Add entity',
  search: 'Search entities', noneFound: 'No matching entities.', narrow: 'Type a name to narrow the list.',
};

export const LANGUAGES = { pl, en };
export const texts = (language) => (String(language || '').toLowerCase().startsWith('pl') ? pl : en);

// Tam, gdzie Home Assistant nie podaje karcie obiektu hass (edytor, lista kart).
export function pageTexts() {
  const hass = document.querySelector('home-assistant')?.hass;
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('selectedLanguage')); } catch { /* brak zapisu */ }
  return texts(hass?.locale?.language || hass?.language || saved || document.documentElement.lang || navigator.language);
}
