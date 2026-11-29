import { useState } from 'react';
import { useEditor } from '../../store/editorStore';
import { createShape, createSlide, createText, uid } from '../../model/factories';
import type { Presentation, Size, Theme, WidgetElement, WidgetKind } from '../../model/types';

const palette = (t: Theme) => [t.colors.accent1, t.colors.accent2, t.colors.accent3, t.colors.accent4, '#ef4444', '#22c55e', '#f97316', '#0ea5e9'];

export function createWidget(theme: Theme, size: Size, widget: WidgetKind, opts: Partial<WidgetElement> = {}): WidgetElement {
  const k = size.h / 1080;
  const box: Record<WidgetKind, [number, number]> = { spinner: [640, 700], scoreboard: [1200, 520], timer: [460, 520], match: [1300, 640] };
  const [w, h] = box[widget].map((v) => Math.round(v * k));
  return {
    id: uid(),
    type: 'widget',
    name: { spinner: 'Spinner wheel', scoreboard: 'Scoreboard', timer: 'Timer', match: 'Matching game' }[widget],
    x: Math.round((size.w - w) / 2),
    y: Math.round((size.h - h) / 2 + 40 * k),
    w,
    h,
    rotation: 0,
    opacity: 1,
    widget,
    items: widget === 'scoreboard' ? ['Team A', 'Team B', 'Team C'] : widget === 'spinner' ? ['Ana', 'Ben', 'Carlo', 'Dina', 'Eli', 'Faye'] : [],
    pairs: widget === 'match' ? [{ left: 'Evaporation', right: 'Water turns into vapour' }, { left: 'Condensation', right: 'Vapour turns into droplets' }, { left: 'Precipitation', right: 'Water falls as rain or snow' }, { left: 'Collection', right: 'Water gathers in rivers and seas' }] : undefined,
    seconds: widget === 'timer' ? 120 : undefined,
    colors: palette(theme),
    fontFamily: theme.fonts.heading,
    textColor: theme.colors.text,
    ...opts,
  };
}

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

/** Shuffle names into groups and lay them out as cards on a new slide. */
export function groupsSlide(deck: Presentation, names: string[], groups: number, seed = Math.random()) {
  const shuffled = [...names];
  let s = Math.floor(seed * 233280) || 1;
  for (let i = shuffled.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const n = Math.max(1, Math.min(groups, shuffled.length));
  const buckets: string[][] = Array.from({ length: n }, () => []);
  shuffled.forEach((name, i) => buckets[i % n].push(name));
  const slide = createSlide(deck, deck.layouts.find((l) => l.name === 'Title Only')?.id);
  const { w: W, h: H } = deck.size;
  const k = H / 1080;
  slide.elements = [
    createText(deck.theme, { name: 'Title', html: '<p><strong>Our groups</strong></p>', x: Math.round(80 * k), y: Math.round(50 * k), w: W - Math.round(160 * k), h: Math.round(110 * k), style: { fontSize: Math.round(60 * k), fontFamily: deck.theme.fonts.heading, color: deck.theme.colors.heading } }),
  ];
  const cols = n <= 3 ? n : n <= 8 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const rows = Math.ceil(n / cols);
  const gap = Math.round(30 * k);
  const top = Math.round(190 * k);
  const cw = (W - Math.round(160 * k) - gap * (cols - 1)) / cols;
  const ch = (H - top - Math.round(60 * k) - gap * (rows - 1)) / rows;
  const colors = palette(deck.theme);
  buckets.forEach((members, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const fs = Math.max(14, Math.min(34 * k, (ch / (members.length + 2)) * 0.6));
    slide.elements.push(
      createShape(deck.theme, 'roundRect', {
        name: `Group ${i + 1}`,
        x: Math.round(80 * k + c * (cw + gap)),
        y: Math.round(top + r * (ch + gap)),
        w: Math.round(cw),
        h: Math.round(ch),
        fill: colors[i % colors.length],
        effects: { shadow: { x: 0, y: Math.round(10 * k), blur: Math.round(26 * k), color: 'rgba(15,23,42,0.18)' } },
        html: `<p><strong>Group ${i + 1}</strong></p>${members.map((m) => `<p>${m.replace(/[&<>]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[x]!)}</p>`).join('')}`,
        style: { fontFamily: deck.theme.fonts.body, fontSize: Math.round(fs), color: '#ffffff', align: 'center', verticalAlign: 'middle', lineHeight: 1.3, letterSpacing: 0, bold: false, italic: false, underline: false, strike: false },
      }),
    );
  });
  return slide;
}

const NAMES_KEY = 'slidecraft.classNames';
const savedNames = () => {
  try {
    return localStorage.getItem(NAMES_KEY) ?? '';
  } catch {
    return '';
  }
};

export function ClassroomPanel() {
  const deck = useEditor((s) => s.deck)!;
  const [names, setNames] = useState(savedNames() || 'Ana\nBen\nCarlo\nDina\nEli\nFaye\nGio\nHana');
  const [groups, setGroups] = useState(3);
  const [teams, setTeams] = useState('Team A\nTeam B\nTeam C');
  const [minutes, setMinutes] = useState(2);
  const [pairs, setPairs] = useState('Evaporation = Water turns into vapour\nCondensation = Vapour turns into droplets\nPrecipitation = Water falls as rain or snow\nCollection = Water gathers in rivers and seas');
  const st = () => useEditor.getState();
  const remember = (v: string) => {
    setNames(v);
    try {
      localStorage.setItem(NAMES_KEY, v);
    } catch {
      /* ignore */
    }
  };
  const add = (w: WidgetElement) => st().addElement(w);
  const parsedPairs = lines(pairs).map((l) => {
    const m = l.match(/^(.+?)\s*[=:]\s*(.+)$/);
    return m ? { left: m[1].trim(), right: m[2].trim() } : { left: l, right: '?' };
  });

  return (
    <div className="classroom-panel">
      <p className="muted small">Interactive activities. They respond to clicks in the slide show and in shared web pages.</p>

      <h3>🎡 Spinner wheel</h3>
      <label className="field">
        <span>Names (one per line) · saved in this browser</span>
        <textarea rows={5} value={names} onChange={(e) => remember(e.target.value)} />
      </label>
      <button className="btn small block" onClick={() => add(createWidget(deck.theme, deck.size, 'spinner', { items: lines(names).slice(0, 40) }))}>Add spinner to slide</button>

      <h3>👥 Random groups</h3>
      <div className="row gap">
        <label className="field grow">
          <span>Number of groups</span>
          <input type="number" min={2} max={12} value={groups} onChange={(e) => setGroups(Math.max(2, Math.min(12, Number(e.target.value) || 2)))} />
        </label>
        <button
          className="btn small"
          disabled={lines(names).length < 2}
          onClick={() => {
            const slide = groupsSlide(deck, lines(names), groups);
            st().update((d) => {
              const i = d.slides.findIndex((s) => s.id === st().currentSlideId);
              d.slides.splice(i + 1, 0, slide);
            });
            st().setCurrentSlide(slide.id);
          }}
        >
          Make groups slide
        </button>
      </div>
      <p className="muted small">Uses the names above. Click again for a new mix.</p>

      <h3>🏆 Scoreboard</h3>
      <label className="field">
        <span>Teams (one per line)</span>
        <textarea rows={3} value={teams} onChange={(e) => setTeams(e.target.value)} />
      </label>
      <button className="btn small block" onClick={() => add(createWidget(deck.theme, deck.size, 'scoreboard', { items: lines(teams).slice(0, 6) }))}>Add scoreboard</button>

      <h3>⏱️ Timer</h3>
      <div className="row gap">
        <label className="field grow">
          <span>Minutes</span>
          <input type="number" min={0.5} max={60} step={0.5} value={minutes} onChange={(e) => setMinutes(Math.max(0.5, Math.min(60, Number(e.target.value) || 1)))} />
        </label>
        <button className="btn small" onClick={() => add(createWidget(deck.theme, deck.size, 'timer', { seconds: Math.round(minutes * 60) }))}>Add timer</button>
      </div>

      <h3>🧩 Matching game</h3>
      <label className="field">
        <span>Pairs: term = meaning (one per line)</span>
        <textarea rows={5} value={pairs} onChange={(e) => setPairs(e.target.value)} />
      </label>
      <button className="btn small block" disabled={parsedPairs.length < 2} onClick={() => add(createWidget(deck.theme, deck.size, 'match', { pairs: parsedPairs.slice(0, 8) }))}>
        Add matching game
      </button>
      <p className="muted small">In the show, students click a term, then its meaning.</p>
    </div>
  );
}
