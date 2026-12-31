<img src="custom_components/harmonogram_slonce/brand/icon.png" width="96" alt="">

# Harmonogram ze słońcem

**Polski** | [English](README.en.md)

Integracja Home Assistant z własną kartą. Jedna karta zamiast łańcucha: harmonogram, pomocnik, automatyzacja.

- dowolne godziny dla każdego dnia tygodnia, także przez północ,
- trzy tryby: harmonogram i słońce, tylko harmonogram albo tylko słońce,
- warunek słońca: przesunięcie w minutach albo kąt w stopniach,
- sterowanie ręczne do kolejnej zmiany albo do odwołania,
- encje wybierane na karcie: `light`, `switch`, `fan`, `input_boolean`, `group`.

## Instalacja

**Ręcznie:** skopiuj folder `custom_components/harmonogram_slonce` do `config/custom_components/` i uruchom Home Assistant ponownie.

**Przez HACS:** dodaj to repozytorium w **⋮ → Repozytoria niestandardowe** jako „Integracja”, pobierz i uruchom Home Assistant ponownie.

Potem:

1. **Ustawienia → Urządzenia oraz usługi → Dodaj integrację → Harmonogram ze słońcem.** Podaj nazwę. Możesz od razu skopiować godziny z pomocnika Harmonogram. Pomocnik się nie zmieni.
2. Odśwież przeglądarkę, na dashboardzie wybierz **Dodaj kartę → Harmonogram ze słońcem** i dodaj encje na karcie.

Karty nie trzeba dodawać do zasobów. Każdy kolejny harmonogram to kolejne dodanie integracji.

## Język

Polski i angielski. Karta używa języka z profilu użytkownika w Home Assistant. Przy innym języku pokazuje teksty po angielsku. Teksty karty: `karta/src/i18n.js`, teksty integracji: `custom_components/harmonogram_slonce/translations/`.

## Kiedy wysyłane są polecenia

Tylko przy zmianie: gdy zaczyna się lub kończy czas świecenia, gdy zmiana na karcie zmienia obecny stan i przy sterowaniu ręcznym. Encje, które już mają właściwy stan, są pomijane. O północy nic nie jest wysyłane.

Encja niedostępna podczas zmiany dostanie polecenie raz, gdy wróci. Tak samo po ponownym uruchomieniu Home Assistant: polecenie wychodzi tylko wtedy, gdy w tym czasie ominęła je zmiana.

## Rozwój

Testy: `pytest` z pakietem `pytest-homeassistant-custom-component`. Karta: `cd karta && npm install && sh build.sh`.
