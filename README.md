<img src="custom_components/harmonogram_slonce/brand/icon.png" width="96" alt="">

# Harmonogram ze słońcem

**Polski** | [English](README.en.md)

Harmonogram lamp dla Home Assistant w jednej karcie: godziny na każdy dzień tygodnia, wschód i zachód słońca, sterowanie ręczne i lista lamp. Bez dodatkowych pomocników i automatyzacji.

<img src="docs/karta-pl.png" width="360" alt="Karta z wykresem tygodnia, godzinami i ustawieniami słońca">

## Co potrafi

- **Trzy tryby:** harmonogram i słońce, tylko harmonogram albo tylko słońce.
- **Godziny:** do 12 przedziałów na każdy dzień tygodnia, także przez północ.
- **Słońce:** przesunięcie w minutach albo kąt w stopniach, osobno dla zachodu i wschodu.
- **Sterowanie ręczne:** do końca tej strefy, do końca następnej albo do odwołania.
- **Lampy dodawane na karcie:** encje `light`, `switch`, `fan`, `input_boolean` i `group`.
- **Polecenia tylko przy zmianie:** nic nie jest ponawiane, także o północy.
- **Wygląd:** własna nazwa, ikona i kolor pasków, jasny i ciemny motyw, telefon i komputer.

## Instalacja

Wymagany jest Home Assistant 2025.4 lub nowszy.

### Przez HACS

1. W HACS otwórz **⋮ → Repozytoria niestandardowe**.
2. Wklej `https://github.com/smartPam/harmonogram-slonce`, wybierz typ **Integracja** i kliknij **Dodaj**.
3. Znajdź na liście **Harmonogram ze słońcem** i pobierz go.
4. Uruchom Home Assistant ponownie.

### Ręcznie

Skopiuj folder `custom_components/harmonogram_slonce` do `config/custom_components/` i uruchom Home Assistant ponownie.

## Pierwszy harmonogram

1. Otwórz **Ustawienia → Urządzenia oraz usługi → Dodaj integrację** i wybierz **Harmonogram ze słońcem**.
2. Podaj nazwę, np. „Lampy ogród”. Jeśli masz już pomocnika Harmonogram, możesz skopiować z niego godziny. Pomocnik się nie zmieni.
3. Odśwież stronę w przeglądarce (Ctrl+F5).
4. Na dashboardzie wybierz **Edytuj → Dodaj kartę → Harmonogram ze słońcem**, wskaż harmonogram i zapisz.
5. Na karcie rozwiń **Sterowane encje**, kliknij **Dodaj encję** i wybierz lampy.

Karty nie trzeba dodawać do zasobów. Kolejny harmonogram to kolejne dodanie integracji.

> Harmonogram zaczyna sterować lampą od razu po jej dodaniu. Wcześniej wyłącz inne automatyzacje tych samych lamp, żeby się nie przełączały nawzajem.

## Jak używać karty

### Tryb

Przełącznik u góry decyduje, co steruje lampami. Karta chowa to, co w danym trybie nie działa. Ukryte ustawienia nie są kasowane.

| Tryb | Kiedy lampy świecą |
|---|---|
| **Harmonogram i słońce** | w ustawionych godzinach, ale tylko gdy jest ciemno |
| **Harmonogram** | w ustawionych godzinach, bez względu na słońce |
| **Słońce** | całą noc, od zachodu do wschodu |

| Harmonogram | Słońce |
|---|---|
| <img src="docs/godziny-pl.png" width="300" alt="Karta w trybie Harmonogram"> | <img src="docs/slonce-pl.png" width="300" alt="Karta w trybie Słońce"> |

### Godziny

- Kliknij dzień na wykresie. Potem przesuń linie **< >** albo wybierz godziny w polach pod wykresem.
- **Dodaj godziny** tworzy kolejny przedział, **×** go usuwa. Usunięcie można od razu cofnąć.
- **Kopiuj na inne dni** przenosi godziny wybranego dnia na zaznaczone dni.
- Jeśli godzina wyłączenia jest wcześniejsza niż włączenia, lampy zgasną następnego dnia. Przedział 20:00–01:00 ustawiony w piątek kończy się w sobotę o 01:00.

Żółty pasek oznacza, że lampy świecą. Przyciemniony to ustawione godziny, w których jest jeszcze jasno, więc lampy nie świecą. Czerwona kreska to teraz.

### Słońce

Ustawienia słońca są wspólne dla całego tygodnia. Godziny wschodu i zachodu są liczone osobno dla każdego dnia, dla położenia ustawionego w Home Assistant.

- **Czas:** przesunięcie od −120 do +120 minut. `+15 min` przy zachodzie to 15 minut po zachodzie, `−15 min` przy wschodzie to 15 minut przed wschodem.
- **Kąt °:** wysokość słońca od −12° do +12°. 0° to mniej więcej horyzont, a wartości ujemne oznaczają słońce pod horyzontem. Kąt lepiej oddaje, jak ciemno jest naprawdę, bo zmierzch trwa różnie długo w różnych porach roku.

Łuk u góry pokazuje w dzień słońce, a w nocy księżyc, oraz czas do zachodu albo wschodu.

### Sterowanie ręczne

- **Włącz** i **Wyłącz** przełączają wszystkie lampy harmonogramu.
- Po kliknięciu wybierasz, jak długo ma tak zostać. Karta podpowiada godziny z harmonogramu, np. **Do 00:00**, **Do 07:30** albo **Do odwołania**, czyli do chwili, gdy wybierzesz **Automat**.
- **Impreza do rana:** lampy mają zgasnąć o 00:00, a chcesz, żeby świeciły dalej. Kliknij **Włącz** i drugą godzinę, np. **Do 07:30**. Lampy pominą wyłączenie o północy i zgasną na końcu następnej strefy.
- **Pominięcie strefy:** gdy lampy są zgaszone, kliknij **Wyłącz** i drugą godzinę. Najbliższa strefa zostanie pominięta.
- Potem harmonogram sam wraca do pracy.
- Lampę można też przełączyć zwykłym włącznikiem. Harmonogram tego nie cofa, zadziała dopiero przy następnej zmianie.

### Wyłączanie i zwijanie

Przełącznik w prawym górnym rogu włącza i wyłącza automatykę. Lampy zostają wtedy w takim stanie, w jakim były, a karta zwija się do nagłówka. Strzałka obok zwija i rozwija kartę w każdej chwili.

## Nazwa, ikona i kolor

Wejdź w edycję dashboardu i otwórz ustawienia karty. Możesz tam zmienić nazwę, **ikonę** i kolor pasków. Bez wyboru ikoną jest żarówka.

To samo w YAML:

```yaml
type: custom:harmonogram-card
entity: switch.lampy_ogrod
name: Lampy ogród
icon: mdi:outdoor-lamp
color: [255, 201, 51]
```

| Opcja | Opis |
|---|---|
| `entity` | przełącznik harmonogramu, wymagany |
| `name` | nazwa na karcie, domyślnie nazwa harmonogramu |
| `icon` | ikona na karcie, domyślnie `mdi:lightbulb` |
| `color` | kolor pasków jako `[R, G, B]`, domyślnie żółty |

## Użycie w automatyzacjach

Każdy harmonogram to encja `switch`. Możesz ją włączać i wyłączać jak każdą inną, np. żeby zatrzymać harmonogram na czas przyjęcia:

```yaml
action: switch.turn_off
target:
  entity_id: switch.lampy_ogrod
```

## Kiedy wysyłane są polecenia

Tylko przy zmianie: gdy zaczyna się lub kończy czas świecenia, gdy zmiana na karcie zmienia obecny stan i przy sterowaniu ręcznym. Encje, które już mają właściwy stan, są pomijane. O północy nic nie jest wysyłane.

Encja niedostępna podczas zmiany dostanie polecenie raz, gdy wróci. Tak samo po ponownym uruchomieniu Home Assistant: polecenie wychodzi tylko wtedy, gdy w tym czasie ominęła je zmiana.

## Aktualizacja i usuwanie

**Aktualizacja:** w HACS otwórz dodatek, wybierz **⋮ → Pobierz ponownie**, uruchom Home Assistant ponownie i odśwież stronę (Ctrl+F5). Ustawienia zostają.

**Usuwanie:** usuń kartę z dashboardu, potem integrację w **Urządzenia oraz usługi**, a na końcu dodatek w HACS. Usunięcie integracji kasuje jej godziny i ustawienia.

## Gdy coś nie działa

- **Nie ma karty na liście albo widać starą wersję:** odśwież stronę przez Ctrl+F5, a aplikację na telefonie zamknij i otwórz ponownie. Sprawdź też, czy Home Assistant był uruchomiony ponownie po instalacji.
- **Nie ma integracji na liście:** uruchom Home Assistant ponownie i odśwież stronę.
- **Lampy się nie zapalają:** sprawdź tryb i czy pasek nie jest przyciemniony. Jeśli jest, o tej porze jest jeszcze jasno.
- **Lampy przełączają się w nieoczekiwanych chwilach:** sprawdź, czy nie steruje nimi inna automatyzacja lub drugi harmonogram.
- **W HACS brakuje ikony:** HACS nie pokazuje jeszcze ikon dostarczanych z dodatkiem. W Home Assistant 2026.3 i nowszym ikona jest widoczna przy integracji.

Inny problem zgłoś w [Issues](https://github.com/smartPam/harmonogram-slonce/issues). Podaj wersję dodatku i Home Assistant.

## Język

Polski i angielski, zgodnie z językiem profilu użytkownika w Home Assistant. Przy innym języku karta pokazuje teksty po angielsku.

## Rozwój

- Testy: `pytest` z pakietem `pytest-homeassistant-custom-component`.
- Karta: `cd karta && npm install && sh build.sh`.
- Teksty karty: `karta/src/i18n.js`, teksty integracji: `custom_components/harmonogram_slonce/translations/`.
