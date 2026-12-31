"""Obliczenia harmonogramu. Bez zależności od Home Assistant."""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta, tzinfo

DAY = 1440
type Segment = tuple[datetime, datetime]


@dataclass(frozen=True, slots=True)
class SunDay:
    """Słońce w jednym dniu, czasy w UTC."""

    noon: datetime
    rise: datetime | None
    set: datetime | None
    # Od kiedy wieczorem i do kiedy rano jest „ciemno” według ustawień.
    dark_from: datetime | None
    dark_to: datetime | None


def local_to_utc(day: date, minute: int, tz: tzinfo) -> datetime:
    """Godzina zegarowa danego dnia jako UTC (minute może wynosić 1440)."""
    day += timedelta(days=minute // DAY)
    minute %= DAY
    wall = datetime.combine(day, time(minute // 60, minute % 60), tz)
    return wall.astimezone(UTC)


def merge(segments: Iterable[Segment]) -> list[Segment]:
    """Połącz nachodzące i stykające się przedziały."""
    out: list[Segment] = []
    for start, end in sorted(segments):
        if out and start <= out[-1][1]:
            out[-1] = (out[-1][0], max(out[-1][1], end))
        else:
            out.append((start, end))
    return out


def intersect(first: list[Segment], second: list[Segment]) -> list[Segment]:
    """Część wspólna dwóch list przedziałów."""
    out = []
    for a_start, a_end in first:
        for b_start, b_end in second:
            start, end = max(a_start, b_start), min(a_end, b_end)
            if start < end:
                out.append((start, end))
    return merge(out)


def planned(week: list[list[list[int]]], days: list[date], tz: tzinfo) -> list[Segment]:
    """Godziny z harmonogramu. Przedział należy do dnia, w którym się zaczyna."""
    out = []
    for day in days:
        for start, end in week[day.weekday()]:
            if start == end:
                continue
            begin = local_to_utc(day, start, tz)
            finish = local_to_utc(day, end if end > start else end + DAY, tz)
            if begin < finish:
                out.append((begin, finish))
    return merge(out)


def nights(sun: Callable[[date], SunDay], days: list[date]) -> list[Segment]:
    """Okresy ciemności: od wieczora dnia do rana następnego dnia."""
    out = []
    for day in days:
        start, end = sun(day).dark_from, sun(day + timedelta(days=1)).dark_to
        if start and end and start < end:
            out.append((start, end))
    return merge(out)


def lit_segments(
    week: list[list[list[int]]],
    sun: Callable[[date], SunDay],
    today: date,
    tz: tzinfo,
    source: str = "both",
    ahead: int = 8,
) -> list[Segment]:
    """Kiedy encje mają być włączone: godziny, ciemność albo jedno ORAZ drugie."""
    days = [today + timedelta(days=i) for i in range(-2, ahead + 1)]
    if source == "hours":
        return planned(week, days, tz)
    if source == "sun":
        return nights(sun, days)
    return intersect(planned(week, days, tz), nights(sun, days))


def state_at(segments: list[Segment], now: datetime) -> tuple[bool, datetime | None]:
    """Stan w danej chwili i moment następnej zmiany."""
    for start, end in segments:
        if now < start:
            return False, start
        if now < end:
            return True, end
    return False, None


def upcoming(
    segments: list[Segment], now: datetime, limit: datetime
) -> tuple[list[datetime], list[datetime]]:
    """Dwa najbliższe włączenia i dwa najbliższe wyłączenia.

    Zmiany od „limit” to tylko koniec obliczanego okresu, więc się nie liczą.
    """
    starts = [start for start, _ in segments if now < start < limit]
    ends = [end for _, end in segments if now < end < limit]
    return starts[:2], ends[:2]


def minutes_of(moment: datetime | None, day: date, tz: tzinfo) -> int | None:
    """Minuta doby zegarowej liczona od początku podanego dnia."""
    if moment is None:
        return None
    local = (moment + timedelta(seconds=30)).astimezone(tz)
    return (local.date() - day).days * DAY + local.hour * 60 + local.minute


def night_minutes(segments: list[Segment], day: date, tz: tzinfo) -> list[list[int]]:
    """Ciemne części doby jako minuty, do narysowania wykresu."""
    out = []
    for start, end in segments:
        first = max(0, minutes_of(start, day, tz) or 0)
        last = min(DAY, minutes_of(end, day, tz) or 0)
        if first < last:
            out.append([first, last])
    return out
