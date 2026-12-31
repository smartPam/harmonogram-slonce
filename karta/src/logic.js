// Obliczenia do rysowania. O przełączaniu decyduje integracja, nie karta.
export const DAY = 1440;

export const two = (n) => String(n).padStart(2, '0');
export const mod = (m, n) => ((m % n) + n) % n;
export const fmt = (m) => (m === null || m === undefined ? '—' : two(Math.floor(mod(m, DAY) / 60)) + ':' + two(mod(m, 60)));

export function merge(list) {
  const out = [];
  for (const x of list.slice().sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]);
    else out.push(x.slice());
  }
  return out;
}

export function cut(a, b) {
  const out = [];
  for (const x of a) for (const y of b) {
    const s = Math.max(x[0], y[0]), e = Math.min(x[1], y[1]);
    if (e > s) out.push([s, e]);
  }
  return merge(out);
}

// Godziny widoczne w danym dniu: własne i końcówka z poprzedniego dnia.
export function planned(week, d) {
  const own = week[d].filter((r) => r[0] !== r[1]).map((r) => [r[0], r[1] > r[0] ? r[1] : DAY]);
  const prev = week[(d + 6) % 7].filter((r) => r[1] < r[0] && r[1] > 0).map((r) => [0, r[1]]);
  return merge(own.concat(prev));
}

export const lit = (week, days, d) => cut(planned(week, d), days[d].night);

export function describe(week, days, d, txt) {
  const prev = lit(week, days, (d + 6) % 7), next = lit(week, days, (d + 1) % 7), out = [];
  for (const x of lit(week, days, d)) {
    if (x[0] === 0 && prev.some((p) => p[1] === DAY)) continue; // opisane w poprzednim dniu
    const n = x[1] === DAY && next.find((p) => p[0] === 0);
    out.push(fmt(x[0]) + '–' + (n ? fmt(n[1]) : x[1] === DAY ? '24:00' : fmt(x[1])));
  }
  return out.length ? txt.litAt + out.join(txt.and) : txt.neverLit;
}

// Granice przesuwania jednego końca przedziału, bez wchodzenia na sąsiednie.
export function bounds(list, i, k) {
  const end = (q) => (q[1] <= q[0] ? q[1] + DAY : q[1]);
  const q = list[i], others = list.filter((_, j) => j !== i);
  return k
    ? { v: end(q), min: q[0] + 5, max: Math.min(q[0] + DAY - 5, ...others.map((o) => o[0]).filter((m) => m >= end(q))) }
    : { v: q[0], min: Math.max(0, ...others.map(end).filter((m) => m <= q[0])), max: Math.min(end(q) - 5, DAY - 5) };
}

// Data i godzina w strefie czasowej Home Assistant.
const formats = {};
export function local(date, zone) {
  const p = {};
  formats[zone] ??= new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (const x of formats[zone].formatToParts(date)) p[x.type] = +x.value;
  const day = Date.UTC(p.year, p.month - 1, p.day) / 864e5;
  return { day, minute: p.hour * 60 + p.minute, weekday: mod(day + 3, 7) };
}

export function when(iso, now, zone, txt) {
  const t = local(new Date(iso), zone), n = local(now, zone), diff = t.day - n.day;
  return { time: fmt(t.minute), day: diff <= 0 ? '' : diff === 1 ? txt.tomorrow : txt.short[t.weekday] };
}

export function ago(iso, now, txt) {
  const m = Math.floor((now - new Date(iso)) / 6e4);
  if (m < 1) return txt.now;
  if (m < 60) return txt.minutes(m);
  if (m < 1440) return txt.hours(Math.floor(m / 60));
  return txt.days(Math.floor(m / 1440));
}

// Dzień albo noc teraz: od kiedy, do kiedy, ile zostało i jaka część minęła. Bez wschodu lub zachodu: null.
export function skyNow(days, { weekday, minute }) {
  const today = days[weekday];
  // Dni są z bieżącego tygodnia, więc na jego brzegach bierzemy dzisiejsze godziny (różnica do kilku minut).
  const near = (step, key) => days[weekday + step]?.[key] ?? today[key];
  const { rise, set } = today;
  if (rise === null || set === null) return null;
  const day = minute >= rise && minute < set;
  const from = day ? rise : minute < rise ? near(-1, 'set') : set, to = day ? set : minute < rise ? rise : near(1, 'rise');
  const start = !day && minute < rise ? from - DAY : from, end = !day && minute >= rise ? to + DAY : to;
  return { day, from, to, left: end - minute, part: (minute - start) / (end - start) };
}
