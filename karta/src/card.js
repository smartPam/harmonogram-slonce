import { LitElement, html, svg, css, nothing } from 'lit';
import { guard } from 'lit/directives/guard.js';
import { DAY, two, fmt, cut, planned, lit, describe, bounds, local, when, ago, skyNow } from './logic.js';
import { texts, pageTexts } from './i18n.js';

const DOMAIN = 'harmonogram_slonce';
const ICON = 'mdi:lightbulb';
const DOMAINS = ['light', 'switch', 'fan', 'input_boolean', 'group'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pct = (m) => (m / DAY) * 100 + '%';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const degrees = (n, comma) => (n < 0 ? '−' : n > 0 ? '+' : '') + Math.abs(n).toFixed(1).replace('.', comma) + '°';
const offset = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' min';
const isSchedule = (s) => s.entity_id.startsWith('switch.') && Array.isArray(s.attributes.sun_days) && Array.isArray(s.attributes.week);
const CROSS = html`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"></path></svg>`;

class HarmonogramCard extends LitElement {
  static properties = {
    hass: { attribute: false },
    _config: { state: true }, _day: { state: true }, _draft: { state: true }, _tip: { state: true }, _undo: { state: true },
    _copy: { state: true }, _open: { state: true }, _folds: { state: true }, _picker: { state: true }, _query: { state: true }, _error: { state: true }, _tick: { state: true },
  };

  constructor() {
    super();
    this._folds = {}; this._draft = null; this._day = null; this._tip = null; this._undo = null; this._copy = null;
    this._open = false; this._picker = false; this._query = ''; this._error = ''; this._tick = 0;
  }

  static getStubConfig(hass) {
    const found = Object.values(hass.states).find(isSchedule);
    return { entity: found ? found.entity_id : '' };
  }

  static getConfigForm() {
    const txt = pageTexts(), labels = { entity: txt.schedule, name: txt.name, icon: txt.icon, color: txt.color };
    return {
      schema: [
        { name: 'entity', required: true, selector: { entity: { integration: DOMAIN, domain: 'switch' } } },
        { name: 'name', selector: { text: {} } },
        { name: 'icon', selector: { icon: { placeholder: ICON } } },
        { name: 'color', selector: { color_rgb: {} } },
      ],
      computeLabel: (item) => labels[item.name],
    };
  }

  setConfig(config) {
    this._config = config || {};
    this._folds = {};
    try { if (localStorage.getItem(this._foldKey)) this._folds = { on: true }; } catch { /* brak dostępu */ }
  }

  getCardSize() { return this._folded ? 2 : 12; }

  // Strzałka zwija kartę do nagłówka. Bez wyboru zwija się tylko wyłączony harmonogram.
  // Zwinięcie włączonego jest pamiętane w tej przeglądarce, podgląd wyłączonego tylko do jego włączenia.
  get _folded() {
    const state = this._state?.state;
    return !!state && (this._folds[state] ?? state === 'off');
  }

  get _foldKey() { return DOMAIN + ':folded:' + this._config.entity; }

  _setFold(folded) {
    const { state } = this._state;
    this._folds = { ...this._folds, [state]: folded };
    if (state !== 'on') return;
    try {
      if (folded) localStorage.setItem(this._foldKey, '1');
      else localStorage.removeItem(this._foldKey);
    } catch { /* przeglądarka nie pozwala zapisywać */ }
  }

  _toggle(enabled) {
    if (enabled) this._folds = { on: this._folds.on };
    this.hass.callService('switch', enabled ? 'turn_off' : 'turn_on', { entity_id: this._config.entity });
  }

  getGridOptions() { return { columns: 12, min_columns: 6, rows: 'auto' }; }

  connectedCallback() {
    super.connectedCallback();
    this._clock = setInterval(() => { this._tick += 1; }, 30000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this._clock);
    if (this._queue) this._send();
  }

  shouldUpdate(changed) {
    if (changed.size > 1 || !changed.has('hass') || this._picker) return true;
    const old = changed.get('hass');
    if (!old || !this._state) return true;
    const ids = [this._config.entity, 'sun.sun', ...this._state.attributes.entities];
    return ids.some((id) => old.states[id] !== this.hass.states[id]);
  }

  get _state() {
    const s = this.hass?.states[this._config?.entity];
    return s && isSchedule(s) ? s : null;
  }

  // Zmiana widać od razu, a do Home Assistant idzie po krótkiej chwili.
  _change(changes, { delay = 0, undo = null } = {}) {
    this._draft = { ...this._draft, ...changes };
    this._queue = { ...this._queue, ...changes };
    this._undo = undo;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this._send(), delay);
  }

  async _send() {
    clearTimeout(this._timer);
    const changes = this._queue;
    this._queue = null;
    if (!changes) return;
    try {
      await this.hass.callWS({ type: DOMAIN + '/update', entity_id: this._config.entity, changes });
      this._error = '';
    } catch (err) {
      this._error = this._txt.saveError + (err?.message || this._txt.noConnection);
    }
    setTimeout(() => { if (!this._queue && !this._drag) this._draft = null; }, 300);
  }

  _setWeek(fn, options) {
    const { week } = this._view;
    this._change({ week: week.map((w, i) => (i === this._selected ? fn(w) : w)) }, options);
  }

  get _txt() { return texts(this.hass?.locale?.language || this.hass?.language); }

  get _view() { return { ...this._state.attributes, ...this._draft }; }

  render() {
    if (!this.hass || !this._config) return nothing;
    if (!this._state) {
      return html`<ha-card><div class="empty">${this._config.entity
        ? this._txt.missing(this._config.entity)
        : this._txt.choose}</div></ha-card>`;
    }
    const v = this._view, zone = this.hass.config.time_zone;
    this._now = new Date();
    this._today = local(this._now, zone);
    this._selected = this._day ?? this._today.weekday;
    const rgb = this._config.color;
    const color = Array.isArray(rgb) ? `rgb(${rgb.map(Number).join(',')})` : '#ffc933';
    const folded = this._folded;
    return html`<ha-card class=${folded ? 'folded' : ''} style="--bar: ${color}">
      ${this._header(v, zone)}
      ${folded ? nothing : html`<div class="mode" role="group" aria-label=${this._txt.modeLabel}>${this._segments(['both', 'hours', 'sun'].map((source) => ({ text: this._txt.modes[source], on: v.source === source, pick: () => this._setSource(source) })), 'fit')}</div>
      <div class="columns">
        <div class="column">${this._cached(v)}${v.source === 'sun' ? this._sun(v) : nothing}</div>
        <div class="column">${v.source === 'sun' ? nothing : this._hours(v)}${this._force(v, zone)}${v.source === 'both' ? this._sun(v) : nothing}${this._entities(v)}</div>
      </div>`}
      ${this._error ? html`<div class="toast" role="alert"><span>${this._error}</span></div>` : nothing}
      ${this._undo ? html`<div class="toast" role="status"><span>${this._undo.text}</span><button @click=${this._doUndo}>${this._txt.undo}</button></div>` : nothing}
    </ha-card>`;
  }

  _setSource(source) {
    this._day = null; this._copy = null; this._tip = null;
    this._change({ source });
  }

  // Rysunek słońca i wykres tygodnia powstają od nowa tylko wtedy, gdy zmieniło się coś, co na nich widać.
  _cached(v) {
    const { weekday, minute } = this._today, txt = this._txt;
    return html`${v.source === 'hours' ? nothing : guard([v.sun_days, weekday, minute, txt], () => this._sky(v))}
      ${v.source === 'sun' ? nothing : guard([v.source, v.week, v.sun_days, weekday, minute, this._selected, this._tip, txt], () => this._chart(v))}`;
  }

  _until(iso, zone, prefix) {
    const w = when(iso, this._now, zone, this._txt);
    return (w.day ? w.day + ' ' : '') + prefix + w.time;
  }

  _header(v, zone) {
    const enabled = this._state.state === 'on', folded = this._folded;
    const on = v.entities.some((e) => this.hass.states[e]?.state === 'on');
    const next = v.next_change;
    let text;
    if (!v.entities.length) text = this._txt.addEntities;
    else if (v.force.state !== 'auto') {
      const lit = v.force.state === 'on', until = v.force.until || (lit ? v.next_off : v.next_on)[v.force.mode === 'next' ? 1 : 0];
      text = this._txt.forced(lit, enabled && v.force.mode !== 'hold' && until && this._time(until, zone));
    } else if (!enabled) text = this._txt.automationOff;
    else if (v.schedule_on && !next) text = on ? this._txt.alwaysOn : this._txt.offNow;
    else if (v.schedule_on) text = (on ? this._txt.willGoOff : this._txt.manuallyOff) + this._until(next, zone, this._txt.at);
    else text = next ? this._txt.willLight + this._until(next, zone, this._txt.at) : this._txt.nothingPlanned;
    return html`<div class="head">
      <span class="round ${on ? 'on' : ''}"><ha-icon icon=${this._config.icon || ICON}></ha-icon></span>
      <div class="grow"><div class="title">${this._config.name || this._state.attributes.friendly_name}</div><div class="sub">${text}</div></div>
      <button class="icon" aria-expanded=${!folded} aria-label=${folded ? this._txt.unfold : this._txt.fold} @click=${() => this._setFold(!folded)}><ha-icon icon=${folded ? 'mdi:chevron-down' : 'mdi:chevron-up'}></ha-icon></button>
      <button class="toggle ${enabled ? 'on' : ''}" role="switch" aria-checked=${enabled} aria-label=${this._txt.automation}
        @click=${() => this._toggle(enabled)}><span><i></i></span></button>
    </div>`;
  }

  // Płaski łuk: w dzień słońce od wschodu do zachodu, w nocy księżyc od zachodu do wschodu.
  _sky(v) {
    const txt = this._txt, s = skyNow(v.sun_days, this._today);
    if (!s) return html`<div class="sky none">${txt.noSun}</div>`;
    const { day, from, to, left, part } = s, gap = 0.055;
    const x = (q) => 66 + 268 * q, y = (q) => 38 - 108 * q * (1 - q);
    const path = (a, b) => (b <= a ? '' : 'M' + Array.from({ length: 25 }, (_, i) => { const q = a + ((b - a) * i) / 24; return x(q).toFixed(1) + ' ' + y(q).toFixed(1); }).join('L'));
    const names = day ? [txt.sunrise, txt.sunset] : [txt.sunset, txt.sunrise];
    const wait = (day ? txt.toSunset : txt.toSunrise) + (left >= 60 ? Math.floor(left / 60) + ' h ' : '') + (left % 60) + ' min';
    return html`<div class="sky"><svg viewBox="0 -4 400 53" role="img" aria-label="${names[0]} ${fmt(from)}, ${names[1]} ${fmt(to)}, ${wait}">
      ${svg`<path class="arc" d=${path(part + gap, 1)}></path><path class=${day ? 'arc sun' : 'arc moon'} d=${path(0, part - gap)}></path>
      <g transform="translate(${x(part).toFixed(1)} ${y(part).toFixed(1)})">${day
        ? svg`<path class="rays" d="M10 0H14M-10 0H-14M0 10V14M0 -10V-14M7.1 7.1L9.9 9.9M-7.1 7.1L-9.9 9.9M7.1 -7.1L9.9 -9.9M-7.1 -7.1L-9.9 -9.9"></path><circle class="disc" r="6"></circle>`
        : svg`<path class="crescent" transform="rotate(-25)" d="M3.2 -9A9 9 0 1 0 3.2 9A10.4 10.4 0 0 1 3.2 -9Z"></path>`}</g>
      <text class="hour" x="50" y="42" text-anchor="end">${fmt(from)}</text><text class="hour" x="350" y="42">${fmt(to)}</text>
      <text class="wait" x="200" y="45" text-anchor="middle">${wait}</text>`}
    </svg></div>`;
  }

  updated(changed) {
    const old = changed.get('hass');
    if (!old || changed.has('_tick') || old.themes !== this.hass?.themes || old.selectedTheme !== this.hass?.selectedTheme) this._contrast();
  }

  // Tło karty w motywie może być obrazem albo gradientem, więc kontrast liczymy z koloru tekstu.
  _contrast() {
    const card = this.renderRoot.querySelector('ha-card'), c = card && getComputedStyle(card).color.match(/^rgba?\((\d+)\D+(\d+)\D+(\d+)/);
    if (c) this.style.setProperty('--contrast', c[1] * 0.3 + c[2] * 0.59 + c[3] * 0.11 > 140 ? '#1c1c1c' : '#fff');
  }

  _bars(v, d) {
    const on = lit(v.week, v.sun_days, d);
    return planned(v.week, d).map((p) => {
      const at = (m) => ((m - p[0]) / (p[1] - p[0])) * 100 + '%', stops = [];
      let pos = p[0];
      for (const x of cut(on, [p])) { stops.push(`var(--dim) ${at(pos)} ${at(x[0])}`, `var(--bar) ${at(x[0])} ${at(x[1])}`); pos = x[1]; }
      stops.push(`var(--dim) ${at(pos)} 100%`);
      return html`<span class="bar" style="left: ${pct(p[0])}; width: ${pct(p[1] - p[0])}; background: linear-gradient(90deg, ${stops.join(', ')})"></span>`;
    });
  }

  _chart(v) {
    return html`<div class="chart">
      ${this._txt.short.map((short, d) => {
        const selected = d === this._selected, label = this._txt.full[d] + ', ' + describe(v.week, v.sun_days, d, this._txt);
        const chip = html`<span class="chip ${d === this._today.weekday ? 'today' : ''}">${short}</span>`;
        const inside = html`${this._bars(v, d)}${d === this._today.weekday ? html`<span class="now" style="left: ${pct(this._today.minute)}"></span>` : nothing}`;
        return selected
          ? html`<div class="row selected" role="group" aria-label=${label}>${chip}<span class="track">${inside}${v.week[d].flatMap((_, i) => [this._handle(v, i, 0), this._handle(v, i, 1)])}${this._bubble(v)}</span></div>`
          : html`<button class="row" aria-label=${label} @click=${() => { this._day = d; this._copy = null; this._undo = null; this._tip = null; }}>${chip}<span class="track">${inside}</span></button>`;
      })}
      <div class="axis" aria-hidden="true"><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
      <div class="legend"><span><i class="lit"></i>${this._txt.legendLit}</span>${v.source === 'hours' ? nothing : html`<span><i class="dim"></i>${this._txt.legendDim}</span>`}<span><i class="line"></i>${this._txt.legendNow}</span></div>
      <div class="note">${this._txt.hint}</div>
    </div>`;
  }

  _handle(v, i, k) {
    const b = bounds(v.week[this._selected], i, k);
    const put = (m, delay) => {
      const n = clamp(Math.round(m / 5) * 5, b.min, b.max) % DAY;
      if (n === this._view.week[this._selected][i][k]) return;
      const day = this._selected, week = this._view.week.map((w, d) => (d !== day ? w : w.map((o, j) => (j !== i ? o : k ? [o[0], n] : [n, o[1]]))));
      this._tip = { i, k };
      if (delay === null) this._draft = { ...this._draft, week }; else this._change({ week }, { delay });
    };
    const down = (e) => {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      this._drag = { x: e.clientX, v: b.v, start: b.v, width: e.currentTarget.parentElement.getBoundingClientRect().width };
      this._tip = { i, k };
    };
    const move = (e) => { if (this._drag) put(this._drag.v + ((e.clientX - this._drag.x) / this._drag.width) * DAY, null); };
    const up = () => {
      if (!this._drag) return;
      const moved = b.v !== this._drag.start;
      this._drag = null;
      this._tip = null;
      if (moved) this._change({ week: this._view.week });
    };
    const key = (e) => {
      const by = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -60, PageUp: 60 }[e.key];
      if (by) { e.preventDefault(); e.stopPropagation(); put(b.v + by, 700); }
    };
    return html`<button class="handle ${k ? 'end' : 'start'}" role="slider" aria-label=${k ? this._txt.offAt : this._txt.onAt} aria-valuemin=${b.min} aria-valuemax=${b.max} aria-valuenow=${b.v} aria-valuetext=${fmt(b.v)}
      style="left: ${pct(Math.min(b.v, DAY))}" @pointerdown=${down} @pointermove=${move} @pointerup=${up} @pointercancel=${up} @keydown=${key}
      @focus=${() => { this._tip = { i, k }; }} @blur=${() => { if (!this._drag) this._tip = null; }}>
      <svg aria-hidden="true" width="20" height="40" viewBox="0 0 20 40">${['halo', 'mark'].map((c) => svg`<path class=${c} d="M10 2V38M6 16L2 20L6 24M14 16L18 20L14 24"></path>`)}</svg></button>`;
  }

  _bubble(v) {
    const t = this._tip, list = v.week[this._selected];
    if (!t || !list[t.i]) return nothing;
    const { v: value } = bounds(list, t.i, t.k);
    return html`<span class="bubble" aria-hidden="true" style="left: ${clamp((Math.min(value, DAY) / DAY) * 100, 6, 88)}%">${fmt(value)}${value > DAY ? ' ' + this._txt.tomorrow : ''}</span>`;
  }

  _hours(v) {
    const d = this._selected, list = v.week[d];
    const select = (i, k, part) => {
      const value = list[i][k], now = part ? value % 60 : Math.floor(value / 60);
      const options = part ? (MINUTES.includes(now) ? MINUTES : MINUTES.concat(now).sort((a, b) => a - b)) : HOURS;
      const pick = (e) => { const n = +e.target.value; this._setWeek((w) => w.map((o, j) => { if (j !== i) return o; const c = o.slice(); c[k] = part ? Math.floor(o[k] / 60) * 60 + n : n * 60 + (o[k] % 60); return c; })); };
      return html`<select class=${part ? 'min' : 'hour'} aria-label="${k ? this._txt.off : this._txt.on}, ${part ? this._txt.minute : this._txt.hour}" @change=${pick}>${options.map((o) => html`<option value=${o} .selected=${o === now}>${two(o)}</option>`)}</select>`;
    };
    return html`<section>
      <h3>${this._txt.full[d]}</h3><div class="text">${describe(v.week, v.sun_days, d, this._txt)}</div>
      ${list.map((r, i) => {
        const over = r[1] <= r[0], parts = over ? [[r[0], DAY]] : [r];
        const dark = cut(parts, v.sun_days[d].night).length || (over && cut([[0, r[1]]], v.sun_days[(d + 1) % 7].night).length);
        const note = r[0] === r[1] ? this._txt.sameHours : !dark ? this._txt.bright : over && r[1] > 0 ? this._txt.nextDay : '';
        return html`<div class="range"><div class="field">${select(i, 0, 0)}<span>:</span>${select(i, 0, 1)}</div><span class="soft">${this._txt.to}</span><div class="field">${select(i, 1, 0)}<span>:</span>${select(i, 1, 1)}</div>
          <button class="icon" aria-label=${this._txt.removeHours} @click=${() => this._setWeek((w) => w.filter((_, j) => j !== i), { undo: { text: this._txt.removedHours, changes: { week: v.week } } })}>${CROSS}</button></div>
          ${note ? html`<div class="note ${dark ? '' : 'warn'}">${note}</div>` : nothing}`;
      })}
      <div class="pair"><button class="btn" ?disabled=${list.length >= 12} @click=${() => this._setWeek((w) => w.concat([this._free(w)]))}>${this._txt.addHours}</button>
        <button class="btn" aria-expanded=${!!this._copy} ?disabled=${!list.length && !this._copy} @click=${() => { this._copy = this._copy ? null : []; }}>${this._txt.copyDays}</button></div>
      ${this._copy ? html`<div class="panel"><div class="days">${this._txt.short.map((s, i) => html`<button class="chip ${this._copy.includes(i) ? 'sel' : ''}" ?disabled=${i === d} aria-label=${this._txt.full[i]} aria-pressed=${this._copy.includes(i)}
          @click=${() => { this._copy = this._copy.includes(i) ? this._copy.filter((x) => x !== i) : this._copy.concat(i); }}>${s}</button>`)}</div>
        <div class="pair"><button class="btn plain" @click=${() => { this._copy = [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== d); }}>${this._txt.selectAll}</button>
        <button class="btn main" ?disabled=${!this._copy.length} @click=${() => {
          const to = this._copy; this._copy = null;
          this._change({ week: v.week.map((w, i) => (to.includes(i) ? list.map((r) => r.slice()) : w)) }, { undo: { text: this._txt.copied, changes: { week: v.week } } });
        }}>${this._txt.copy}</button></div></div>` : nothing}
    </section>`;
  }

  // Pierwsze wolne miejsce na nowe godziny.
  _free(list) {
    const ideas = [[330, 450], [1200, 1320], [960, 1080], [1320, 1410], [60, 180], [600, 720]];
    const taken = list.flatMap((r) => (r[1] > r[0] ? [r] : [[r[0], DAY], [0, r[1]]]));
    return ideas.find((x) => !cut([x], taken).length) || [1200, 1320];
  }

  _segments(items, extra = '') {
    return html`<div class="segments ${extra}">${items.map((m) => html`<button class=${m.on ? 'sel ' + (m.kind || '') : ''} aria-pressed=${!!m.on} @click=${m.pick}>${m.text}</button>`)}</div>`;
  }

  // Sama godzina, a gdy to dalej niż za dobę, także dzień tygodnia.
  _time(iso, zone) {
    const w = when(iso, this._now, zone, this._txt);
    return (new Date(iso) - this._now >= 864e5 ? w.day + ' ' : '') + w.time;
  }

  // Włączone ręcznie: do końca tej albo następnej strefy. Wyłączone: do początku najbliższej albo następnej.
  _force(v, zone) {
    const f = v.force, enabled = this._state.state === 'on', txt = this._txt, on = f.state === 'on';
    const times = enabled && f.state !== 'auto' ? (on ? v.next_off : v.next_on) : [];
    const hold = f.mode === 'hold' || !times.length, chosen = f.mode === 'next' && times.length > 1 ? 1 : 0;
    const set = (state, mode) => () => this._change({ force: { state, mode } });
    const note = f.state === 'auto' ? (enabled ? txt.noteAuto : txt.noteDisabled) : hold ? txt.noteHold : txt.noteUntil(on, this._time(times[chosen], zone));
    return html`<section><h3>${txt.manual}</h3>
      ${this._segments([['auto', txt.auto], ['on', txt.on], ['off', txt.off]].map(([s, text]) => ({ text, on: f.state === s, kind: s === 'on' ? 'bright' : '', pick: set(s, 'change') })))}
      ${times.length ? this._segments([...times.map((time, i) => ({ text: txt.until + this._time(time, zone), on: !hold && i === chosen, pick: set(f.state, i ? 'next' : 'change') })), { text: txt.untilCancelled, on: hold, pick: set(f.state, 'hold') }], 'quiet fit') : nothing}
      <div class="note">${note}</div></section>`;
  }

  _sun(v) {
    const s = v.sun, angle = s.mode === 'angle', day = v.sun_days[this._selected];
    const elevation = this.hass.states['sun.sun']?.attributes.elevation;
    const change = (c, delay = 700) => this._change({ sun: { ...this._view.sun, ...c } }, { delay });
    const row = (title, at, base, words, key) => {
      const field = angle ? 'ang_' + key : key, size = angle ? 0.5 : 5, limit = angle ? 12 : 120;
      const diff = at === null || base === null ? null : at - base;
      const text = diff === null ? this._txt.noSun : (diff === 0 ? words[2] : Math.abs(diff) + ' min ' + (diff > 0 ? words[0] : words[1])) + ' (' + fmt(base) + ')';
      const step = (by) => () => change({ [field]: clamp(this._view.sun[field] + by, -limit, limit) });
      return html`<div class="sunrow"><div class="grow"><div>${title} ${fmt(at)}</div><div class="note">${text}</div></div>
        <button class="btn step" aria-label="${title}: ${this._txt.less}" @click=${step(-size)}>−</button><div class="value">${angle ? degrees(s[field], this._txt.comma) : offset(s[field])}</div><button class="btn step" aria-label="${title}: ${this._txt.more}" @click=${step(size)}>+</button></div>`;
    };
    return html`<section class="tight"><div class="line"><h3>${v.source === 'sun' ? this._txt.modes.sun : this._txt.sunTitle}</h3>
      ${this._segments([['time', this._txt.time], ['angle', this._txt.angle]].map(([mode, text]) => ({ text, on: s.mode === mode, pick: () => change({ mode }, 0) })), 'small')}</div>
      ${row(v.source === 'sun' ? this._txt.onAt : this._txt.onFrom, day.dark_from, day.set, this._txt.setWords, 'set')}
      ${row(v.source === 'sun' ? this._txt.offAt : this._txt.offBy, day.dark_to, day.rise, this._txt.riseWords, 'rise')}
      ${angle && typeof elevation === 'number' ? html`<div class="note">${this._txt.sunNow}: ${degrees(elevation, this._txt.comma)}</div>` : nothing}</section>`;
  }

  _name(id) { return this.hass.states[id]?.attributes.friendly_name || id; }

  _entities(v) {
    const ids = v.entities;
    return html`<section class="tight"><h3><button class="fold" aria-expanded=${this._open} @click=${() => { this._open = !this._open; this._picker = false; }}><span class="grow">${this._txt.entities}</span><span class="soft">${this._txt.chosen(ids.length)}</span><ha-icon icon=${this._open ? 'mdi:chevron-up' : 'mdi:chevron-down'}></ha-icon></button></h3>
      ${this._open ? html`${ids.map((id) => {
        const s = this.hass.states[id], gone = !s || s.state === 'unavailable', on = s?.state === 'on';
        return html`<div class="entity"><button class="entity-main" aria-pressed=${on} ?disabled=${gone} @click=${() => this.hass.callService('homeassistant', on ? 'turn_off' : 'turn_on', { entity_id: id })}>
            <span class="round ${on ? 'on' : ''}">${s ? html`<ha-state-icon .hass=${this.hass} .stateObj=${s}></ha-state-icon>` : html`<ha-icon icon="mdi:help"></ha-icon>`}</span>
            <span><span class="name">${this._name(id)}</span><span class="note">${gone ? this._txt.unavailable : ago(s.last_changed, this._now, this._txt)}</span></span></button>
          <button class="icon" aria-label="${this._txt.remove}${this._name(id)}" @click=${() => this._change({ entities: ids.filter((x) => x !== id) }, { undo: { text: this._txt.removed + this._name(id), changes: { entities: ids } } })}>${CROSS}</button></div>`;
      })}
      <button class="btn" aria-expanded=${this._picker} @click=${() => { this._picker = !this._picker; this._query = ''; }}>${this._picker ? this._txt.closeList : this._txt.addEntity}</button>
      ${this._picker ? this._pick(ids) : nothing}` : nothing}</section>`;
  }

  _pick(ids) {
    const q = this._query.trim().toLowerCase();
    const found = Object.values(this.hass.states)
      .filter((s) => DOMAINS.includes(s.entity_id.split('.')[0]) && !ids.includes(s.entity_id) && !isSchedule(s) && (s.entity_id + ' ' + this._name(s.entity_id)).toLowerCase().includes(q))
      .sort((a, b) => (a.entity_id.startsWith('light.') ? 0 : 1) - (b.entity_id.startsWith('light.') ? 0 : 1) || this._name(a.entity_id).localeCompare(this._name(b.entity_id), this._txt.code));
    return html`<div class="panel"><input type="search" placeholder=${this._txt.search} aria-label=${this._txt.search} .value=${this._query} @input=${(e) => { this._query = e.target.value; }}>
      <div class="list">${found.slice(0, 60).map((s) => html`<button @click=${() => { this._picker = false; this._change({ entities: ids.concat(s.entity_id) }); }}><span class="name">${this._name(s.entity_id)}</span><span class="note">${s.entity_id}</span></button>`)}
      ${found.length ? nothing : html`<div class="note pad">${this._txt.noneFound}</div>`}${found.length > 60 ? html`<div class="note pad">${this._txt.narrow}</div>` : nothing}</div></div>`;
  }

  _doUndo() { this._change(this._undo.changes); }

  static styles = css`
    :host { display: block; --ink: var(--primary-text-color, #212121); --soft: var(--secondary-text-color, #727272); --acc: var(--primary-color, #03a9f4); --onacc: var(--text-primary-color, #fff);
      --fill: color-mix(in srgb, var(--ink) 9%, transparent); --fill2: color-mix(in srgb, var(--ink) 17%, transparent); --edge: var(--divider-color, #ddd); }
    ha-card { --dim: color-mix(in srgb, var(--bar) 36%, transparent); padding: 14px; color: var(--ink); font-size: 16px; line-height: 1.35; box-sizing: border-box; }
    * { box-sizing: border-box; }
    button, input, select { font: inherit; color: inherit; }
    button { border: 0; background: none; cursor: pointer; padding: 0; }
    button:disabled { cursor: default; opacity: .5; }
    button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; }
    h3 { margin: 0; font-size: 16px; font-weight: 500; line-height: 1.35; }
    .empty { padding: 8px; color: var(--soft); }
    .grow { flex: 1; min-width: 0; }
    .soft { color: var(--soft); }
    .note { display: block; font-size: 13px; color: var(--soft); overflow-wrap: anywhere; }
    .note.warn { color: var(--warning-color, #b57b00); }
    .pad { padding: 12px 4px; }
    .text { font-size: 15px; color: var(--soft); }
    .head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; } .folded .head { margin-bottom: 0; } .folded .toast { margin-top: 12px; }
    .title { font-size: 18px; font-weight: 500; }
    .sub { font-size: 14px; color: var(--soft); }
    .round { flex: none; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--fill); color: var(--soft); --mdc-icon-size: 22px; }
    .round.on { background: color-mix(in srgb, var(--bar) 26%, transparent); color: var(--state-light-active-color, var(--bar)); }
    .toggle { flex: none; width: 56px; height: 44px; display: grid; place-items: center; }
    .toggle span { width: 52px; height: 30px; border-radius: 15px; padding: 3px; background: var(--disabled-color, #888); display: flex; }
    .toggle i { width: 24px; height: 24px; border-radius: 50%; background: #fff; }
    .toggle.on span { background: var(--acc); justify-content: flex-end; }
    .columns { display: flex; flex-wrap: wrap; gap: 18px 32px; }
    .column { flex: 1 1 300px; min-width: 0; display: flex; flex-direction: column; gap: 18px; }
    .sky { margin-bottom: 12px; } .sky.none { text-align: center; font-size: 13px; color: var(--soft); }
    .sky svg { display: block; width: 100%; max-height: 57px; overflow: visible; }
    .arc { fill: none; stroke: var(--fill2); stroke-width: 4; stroke-linecap: round; } .arc.sun { stroke: #ffc933; } .arc.moon { stroke: #7f98cf; }
    .rays { fill: none; stroke: #ffc933; stroke-width: 2.5; stroke-linecap: round; } .disc { fill: #ffc933; } .crescent { fill: color-mix(in srgb, #8fa8dd 70%, var(--ink)); }
    .hour { font-size: 16px; fill: var(--ink); } .wait { font-size: 14px; fill: var(--soft); }
    .row { display: flex; align-items: center; gap: 8px; width: 100%; height: 44px; padding: 0 6px 0 0; border-radius: 10px; }
    .row.selected { height: 52px; background: color-mix(in srgb, var(--acc) 16%, transparent); }
    .chip { flex: none; width: 36px; height: 32px; border-radius: 8px; display: grid; place-items: center; font-size: 15px; font-weight: 500; background: var(--fill); }
    .chip.today { color: var(--acc); }
    .selected .chip, .chip.sel { background: var(--acc); color: var(--onacc); }
    .track { flex: 1; min-width: 0; position: relative; height: 28px; border-radius: 6px; background: var(--fill); }
    .bar { position: absolute; top: 0; bottom: 0; border-radius: 6px; }
    .now { position: absolute; top: -4px; bottom: -4px; width: 2px; background: var(--error-color, #ff5a4d); }
    .handle { position: absolute; top: -10px; width: 32px; height: 48px; touch-action: none; cursor: ew-resize; z-index: 1; }
    .handle:focus-visible { outline: none; }
    .handle.start { margin-left: -26px; } .handle.end { margin-left: -6px; }
    .handle svg { position: absolute; top: 4px; left: 16px; } .handle.end svg { left: -4px; }
    .handle path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .halo { stroke: var(--contrast, #fff); stroke-width: 4; } .mark { stroke: var(--ink); stroke-width: 1.5; }
    .bubble { position: absolute; bottom: 42px; transform: translateX(-50%); padding: 5px 10px; border-radius: 8px; background: #2b2f36; color: #fff; box-shadow: 0 0 0 1px rgb(255 255 255 / 30%); font-size: 17px; font-weight: 700; white-space: nowrap; pointer-events: none; z-index: 2; }
    .axis { display: flex; justify-content: space-between; padding: 4px 6px 0 44px; font-size: 13px; color: var(--soft); }
    .legend { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 6px 0 4px; font-size: 13px; color: var(--soft); }
    .legend span { display: flex; align-items: center; gap: 6px; } .legend i { width: 14px; height: 14px; border-radius: 3px; }
    .legend .lit { background: var(--bar); } .legend .dim { background: var(--dim); } .legend .line { width: 2px; border-radius: 0; background: var(--error-color, #ff5a4d); }
    section { display: flex; flex-direction: column; gap: 8px; } section.tight { gap: 4px; }
    .range { display: flex; align-items: center; gap: 8px; }
    .field { flex: 1; min-width: 0; height: 38px; display: flex; align-items: center; border: 1px solid var(--edge); border-radius: 10px; background: var(--fill); font-size: 18px; }
    select { flex: 1; min-width: 0; height: 36px; padding: 0 6px; border: 0; border-radius: 10px; background: transparent; appearance: none; cursor: pointer; }
    option { background: Canvas; color: CanvasText; }
    .hour { text-align: right; text-align-last: right; } .min { text-align: left; text-align-last: left; }
    .icon { flex: none; width: 40px; height: 40px; display: grid; place-items: center; color: var(--soft); }
    .pair { display: flex; gap: 8px; } .pair > * { flex: 1; }
    .btn { min-height: 36px; padding: 4px 8px; border-radius: 10px; background: var(--fill); color: var(--acc); font-size: 15px; font-weight: 500; }
    .btn.plain { background: none; } .btn.main { background: var(--acc); color: var(--onacc); }
    .btn.step { flex: none; width: 44px; padding: 0; color: var(--ink); font-size: 22px; line-height: 1; }
    .panel { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 10px; background: var(--fill); }
    .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; } .days .chip { width: auto; height: 36px; }
    .segments { display: flex; padding: 2px; border-radius: 10px; background: var(--fill); }
    .segments button { flex: 1; min-width: 0; min-height: 34px; padding: 0 6px; border-radius: 8px; font-size: 15px; font-weight: 500; }
    .mode { margin-bottom: 16px; } .segments.fit button { flex: 1 1 auto; font-size: 14px; }
    .segments.small { flex: none; } .segments.small button { min-width: 62px; }
    .segments .sel { background: var(--acc); color: var(--onacc); } .segments .bright { background: var(--bar); color: #1c1c1c; }
    .segments.quiet .sel { background: var(--fill2); color: var(--ink); }
    .line { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .sunrow { display: flex; align-items: center; gap: 4px; min-height: 46px; font-size: 15px; }
    .value { flex: none; width: 66px; text-align: center; font-size: 16px; font-weight: 500; }
    .fold { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 44px; text-align: left; font-weight: 500; } .fold .soft { font-size: 15px; font-weight: 400; }
    .entity { display: flex; align-items: center; }
    .entity-main { flex: 1; min-width: 0; min-height: 50px; display: flex; align-items: center; gap: 12px; text-align: left; } .entity-main > span:last-child { min-width: 0; }
    .name { display: block; font-size: 15px; font-weight: 500; }
    input { height: 40px; padding: 0 12px; border: 1px solid var(--edge); border-radius: 10px; background: var(--fill); font-size: 16px; }
    .list { max-height: 260px; overflow-y: auto; } .list button { display: block; width: 100%; min-height: 48px; padding: 4px; text-align: left; }
    .toast { position: sticky; bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; padding: 4px 6px 4px 14px; border-radius: 10px; background: #2b2f36; color: #fff; box-shadow: 0 0 0 1px rgb(255 255 255 / 30%); font-size: 15px; z-index: 3; }
    .toast button { min-height: 40px; padding: 0 12px; font-weight: 700; }
  `;
}

if (!customElements.get('harmonogram-card')) {
  customElements.define('harmonogram-card', HarmonogramCard);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: 'harmonogram-card', name: pageTexts().cardName, description: pageTexts().cardInfo, preview: false });
}
