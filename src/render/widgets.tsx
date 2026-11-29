import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import type { WidgetElement } from '../model/types';

/** True inside the slide show / HTML player: widgets respond to clicks there. */
export const InteractiveContext = createContext(false);

/** Keep clicks on a widget from advancing the slide show. */
const stop = (e: SyntheticEvent) => e.stopPropagation();
const guard = { onClick: stop, onPointerDown: stop, onMouseDown: stop, onContextMenu: stop, onWheel: stop };

export function WidgetContent({ el }: { el: WidgetElement }) {
  const live = useContext(InteractiveContext);
  const style: CSSProperties = { fontFamily: el.fontFamily, color: el.textColor };
  const unit = Math.min(el.w, el.h) / 100; // 1% of the smaller side: everything scales with the box
  switch (el.widget) {
    case 'spinner':
      return <Spinner el={el} live={live} style={style} unit={unit} />;
    case 'scoreboard':
      return <Scoreboard el={el} live={live} style={style} unit={unit} />;
    case 'timer':
      return <Timer el={el} live={live} style={style} unit={unit} />;
    case 'match':
      return <Match el={el} live={live} style={style} unit={unit} />;
  }
}

interface Props {
  el: WidgetElement;
  live: boolean;
  style: CSSProperties;
  unit: number;
}

// ------------------------------------------------------------------ Spinner wheel
function Spinner({ el, live, style, unit }: Props) {
  const names = el.items.length ? el.items : ['Add names'];
  const [turn, setTurn] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const seg = 360 / names.length;
  const spin = () => {
    if (spinning) return;
    const pick = Math.floor(Math.random() * names.length);
    // Land the pointer (top) in the middle of segment `pick`, after 5–7 full turns.
    const target = 360 * (5 + Math.floor(Math.random() * 3)) + (360 - (pick * seg + seg / 2));
    setWinner(null);
    setSpinning(true);
    setTurn((t) => t - (t % 360) + target);
    setTimeout(() => {
      setSpinning(false);
      setWinner(names[pick]);
    }, 4200);
  };
  const r = 48;
  const path = (i: number) => {
    const a0 = ((i * seg - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
    const large = seg > 180 ? 1 : 0;
    return names.length === 1
      ? `M50 50m-${r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0`
      : `M50 50L${50 + r * Math.cos(a0)} ${50 + r * Math.sin(a0)}A${r} ${r} 0 ${large} 1 ${50 + r * Math.cos(a1)} ${50 + r * Math.sin(a1)}Z`;
  };
  const fontSize = Math.max(2.4, Math.min(6, 40 / names.length + 1.5));
  return (
    <div className="wg wg-spinner" style={style} {...(live ? guard : {})}>
      <div className="wg-wheel-wrap">
        <svg viewBox="0 0 100 100" className="wg-wheel" style={{ transform: `rotate(${turn}deg)`, transition: spinning ? 'transform 4.2s cubic-bezier(.12,.6,.1,1)' : 'none' }}>
          {names.map((n, i) => {
            const mid = i * seg + seg / 2;
            return (
              <g key={i}>
                <path d={path(i)} fill={el.colors[i % el.colors.length]} stroke="#fff" strokeWidth={0.6} />
                <text x={50} y={50} transform={`rotate(${mid - 90} 50 50) translate(${r * 0.58} 0)`} fill="#fff" fontSize={fontSize} fontWeight={700} textAnchor="middle" dominantBaseline="middle">
                  {n.length > 14 ? `${n.slice(0, 13)}…` : n}
                </text>
              </g>
            );
          })}
          <circle cx={50} cy={50} r={7} fill="#fff" stroke="rgba(0,0,0,.15)" strokeWidth={0.6} />
        </svg>
        <div className="wg-pointer" />
        {live ? (
          <button className="wg-spin-btn" style={{ fontSize: unit * 5 }} onClick={spin} disabled={spinning}>
            {spinning ? '…' : 'SPIN'}
          </button>
        ) : (
          <span className="wg-spin-btn static" style={{ fontSize: unit * 5 }}>SPIN</span>
        )}
      </div>
      {winner && (
        <div className="wg-winner" style={{ fontSize: unit * 8 }} role="status">
          🎉 {winner}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Scoreboard
function Scoreboard({ el, live, style, unit }: Props) {
  const teams = el.items.length ? el.items : ['Team 1', 'Team 2'];
  const [scores, setScores] = useState<number[]>(() => teams.map(() => 0));
  useEffect(() => setScores((s) => teams.map((_, i) => s[i] ?? 0)), [teams.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = Math.max(...scores);
  const add = (i: number, d: number) => setScores((s) => s.map((v, j) => (j === i ? Math.max(0, v + d) : v)));
  return (
    <div className="wg wg-score" style={{ ...style, gap: unit * 3 }} {...(live ? guard : {})}>
      {teams.map((t, i) => (
        <div key={i} className={`wg-team ${live && best > 0 && scores[i] === best ? 'lead' : ''}`} style={{ background: el.colors[i % el.colors.length], borderRadius: unit * 4, padding: unit * 3 }}>
          <div className="wg-team-name" style={{ fontSize: unit * 7 }}>{t}</div>
          <div className="wg-team-score" style={{ fontSize: unit * 22 }} aria-live="polite">{scores[i]}</div>
          {live && (
            <div className="wg-team-btns">
              <button style={{ fontSize: unit * 6 }} aria-label={`Take a point from ${t}`} onClick={() => add(i, -1)}>−</button>
              <button style={{ fontSize: unit * 6 }} aria-label={`Give ${t} a point`} onClick={() => add(i, 1)}>+</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ Timer
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s % 60)) % 60).padStart(2, '0')}`;
function Timer({ el, live, style, unit }: Props) {
  const total = Math.max(5, el.seconds ?? 60);
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      const l = Math.max(0, (endAt.current - Date.now()) / 1000);
      setLeft(l);
      if (l <= 0) setRunning(false);
    }, 200);
    return () => clearInterval(t);
  }, [running]);
  const toggle = () => {
    if (running) setRunning(false);
    else {
      const start = left <= 0 ? total : left;
      endAt.current = Date.now() + start * 1000;
      setLeft(start);
      setRunning(true);
    }
  };
  const frac = left / total;
  const C = 2 * Math.PI * 44;
  const color = left <= 0 ? '#dc2626' : frac < 0.2 ? '#f59e0b' : el.colors[0];
  return (
    <div className={`wg wg-timer ${left <= 0 ? 'done' : ''}`} style={style} {...(live ? guard : {})}>
      <svg viewBox="0 0 100 100" className="wg-timer-ring">
        <circle cx={50} cy={50} r={44} fill="none" stroke="rgba(0,0,0,.08)" strokeWidth={7} />
        <circle cx={50} cy={50} r={44} fill="none" stroke={color} strokeWidth={7} strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset .2s linear, stroke .3s' }} />
        <text x={50} y={52} textAnchor="middle" dominantBaseline="middle" fontSize={20} fontWeight={800} fill={el.textColor}>
          {left <= 0 ? "Time's up!" : fmt(left)}
        </text>
      </svg>
      {live && (
        <div className="wg-timer-btns">
          <button style={{ fontSize: unit * 5 }} onClick={toggle}>{running ? 'Pause' : left < total && left > 0 ? 'Resume' : 'Start'}</button>
          <button style={{ fontSize: unit * 5 }} onClick={() => { setRunning(false); setLeft(total); }}>Reset</button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Matching game
function shuffle<T>(a: T[], seed: number): T[] {
  const out = [...a];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  // Never show the answers in order.
  if (out.length > 1 && out.every((v, i) => v === a[i])) out.push(out.shift()!);
  return out;
}
function Match({ el, live, style, unit }: Props) {
  const pairs = el.pairs?.length ? el.pairs : [{ left: 'Term', right: 'Meaning' }];
  const order = useMemo(() => shuffle(pairs.map((_, i) => i), pairs.length * 7 + el.id.length), [pairs, el.id]);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);
  const tryMatch = (rightIndex: number) => {
    if (picked == null || done.has(rightIndex)) return;
    if (picked === rightIndex) {
      setDone((d) => new Set(d).add(rightIndex));
      setPicked(null);
    } else {
      setWrong(rightIndex);
      setTimeout(() => setWrong(null), 500);
    }
  };
  const fs = Math.max(unit * 3.2, Math.min(unit * 6, (el.h / pairs.length) * 0.22));
  const all = done.size === pairs.length;
  // Outside the show (editor, thumbnails) cards are plain blocks: thumbnails are buttons
  // themselves, and a button may not contain another button.
  const Card = live ? 'button' : 'div';
  return (
    <div className="wg wg-match" style={{ ...style, fontSize: fs }} {...(live ? guard : {})}>
      <div className="wg-col">
        {pairs.map((p, i) => (
          <Card
            key={i}
            {...(live ? { disabled: done.has(i), onClick: () => setPicked(i) } : {})}
            className={`wg-card left ${picked === i ? 'picked' : ''} ${done.has(i) ? 'ok' : ''}`}
            style={{ borderColor: el.colors[i % el.colors.length] }}
          >
            {p.left}
          </Card>
        ))}
      </div>
      <div className="wg-col">
        {order.map((i) => (
          <Card key={i} {...(live ? { disabled: done.has(i), onClick: () => tryMatch(i) } : {})} className={`wg-card right ${done.has(i) ? 'ok' : ''} ${wrong === i ? 'bad' : ''}`}>
            {pairs[i].right}
          </Card>
        ))}
      </div>
      {live && all && <div className="wg-winner" style={{ fontSize: unit * 8 }} role="status">🌟 All matched!</div>}
      {live && !all && (
        <button className="wg-reveal" style={{ fontSize: fs * 0.6 }} onClick={() => setDone(new Set(pairs.map((_, i) => i)))}>Show answers</button>
      )}
    </div>
  );
}
