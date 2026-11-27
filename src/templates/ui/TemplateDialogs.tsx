import { useMemo, useState } from 'react';
import { Modal } from '../../ui/Modal';
import { Icon } from '../../ui/Icon';
import { SlideThumb } from '../../render/SlideView';
import { BLUEPRINTS, getBlueprint } from '../blueprints';
import { STYLES, type DesignStyle } from '../styles';
import { generateDeck, pickSlides } from '../generator';
import { previewDeck, type TemplateEntry } from '../gallery';
import { SLIDE_SIZES } from '../../model/factories';
import { db } from '../../storage/db';
import { navigate } from '../../app/router';
import type { Presentation } from '../../model/types';

type SizeKey = keyof typeof SLIDE_SIZES;

async function openNewDeck(deck: Presentation) {
  await db.decks.put(deck);
  navigate({ name: 'edit', id: deck.id });
}

function StylePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="style-picker" role="radiogroup" aria-label="Design style">
      {STYLES.map((s) => (
        <button key={s.id} role="radio" aria-checked={value === s.id} className={`style-swatch ${value === s.id ? 'active' : ''}`} title={s.name} onClick={() => onChange(s.id)}>
          <StyleChip s={s} />
          <span>{s.name}</span>
        </button>
      ))}
    </div>
  );
}

function StyleChip({ s }: { s: DesignStyle }) {
  const c = s.theme.colors;
  return (
    <span className="style-chip" style={{ fontFamily: s.theme.fonts.heading }}>
      <span style={{ background: c.accent1 }} />
      <span style={{ background: c.accent2 }} />
      <span style={{ background: s.card, color: c.heading }}>Aa</span>
    </span>
  );
}

/** Preview a gallery template, recolour it with any style, then use it. */
export function TemplatePreview({ entry, onClose }: { entry: TemplateEntry; onClose: () => void }) {
  const [styleId, setStyleId] = useState(entry.styleId);
  const [animate, setAnimate] = useState(true);
  const [busy, setBusy] = useState(false);
  const deck = previewDeck(entry.blueprintId, styleId);
  const [active, setActive] = useState(0);
  const slide = deck.slides[Math.min(active, deck.slides.length - 1)];

  const use = async () => {
    setBusy(true);
    await openNewDeck(generateDeck({ blueprintId: entry.blueprintId, styleId, animate }));
  };

  return (
    <Modal title={`${entry.name} template`} onClose={onClose} wide>
      <div className="preview-layout">
        <div className="preview-main">
          <div className="preview-big">
            <SlideThumb deck={deck} slide={slide} width={620} />
          </div>
          <div className="preview-strip">
            {deck.slides.map((s, i) => (
              <button key={s.id} className={`preview-mini ${i === active ? 'active' : ''}`} onClick={() => setActive(i)} aria-label={`Slide ${i + 1}`}>
                <SlideThumb deck={deck} slide={s} width={96} />
              </button>
            ))}
          </div>
        </div>
        <aside className="preview-side">
          <p className="muted">{entry.description}</p>
          <h3>Style</h3>
          <StylePicker value={styleId} onChange={setStyleId} />
          <label className="check">
            <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
            Include animations and transitions
          </label>
          <button className="btn primary block" disabled={busy} onClick={() => void use()}>
            <Icon name="template" /> {busy ? 'Creating…' : 'Use this template'}
          </button>
        </aside>
      </div>
    </Modal>
  );
}

/**
 * Template generator: topic + structure + style + length → a complete deck.
 * Works offline. (Topic-specific writing with Claude arrives with the AI phase.)
 */
export function GenerateDialog({ onClose, initialBlueprint }: { onClose: () => void; initialBlueprint?: string }) {
  const [topic, setTopic] = useState('');
  const [blueprintId, setBlueprintId] = useState(initialBlueprint ?? BLUEPRINTS[0].id);
  const [styleId, setStyleId] = useState('aurora');
  const bp = getBlueprint(blueprintId);
  const [count, setCount] = useState(bp.slides.length);
  const [animate, setAnimate] = useState(true);
  const [size, setSize] = useState<SizeKey>('widescreen');
  const [busy, setBusy] = useState(false);

  const preview = useMemo(
    () => generateDeck({ blueprintId, styleId, topic, slideCount: count, animate: false, size: { w: SLIDE_SIZES[size].w, h: SLIDE_SIZES[size].h } }),
    [blueprintId, styleId, topic, count, size],
  );
  const kinds = pickSlides(bp, count).map((s) => s.kind);

  const surprise = () => {
    const b = BLUEPRINTS[Math.floor(Math.random() * BLUEPRINTS.length)];
    setBlueprintId(b.id);
    setCount(b.slides.length);
    setStyleId(STYLES[Math.floor(Math.random() * STYLES.length)].id);
  };

  const generate = async () => {
    setBusy(true);
    const { w, h } = SLIDE_SIZES[size];
    await openNewDeck(generateDeck({ blueprintId, styleId, topic, slideCount: count, animate, size: { w, h } }));
  };

  return (
    <Modal title="Generate a presentation" onClose={onClose} wide>
      <div className="preview-layout">
        <div className="gen-form">
          <label className="field">
            <span>What is your presentation about?</span>
            <input
              autoFocus
              value={topic}
              maxLength={80}
              placeholder={bp.defaultTopic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !busy && void generate()}
            />
          </label>
          <div className="field">
            <span>Presentation type</span>
            <div className="bp-grid">
              {BLUEPRINTS.map((b) => (
                <button
                  key={b.id}
                  className={`bp-btn ${b.id === blueprintId ? 'active' : ''}`}
                  onClick={() => {
                    setBlueprintId(b.id);
                    setCount(b.slides.length);
                  }}
                  title={b.description}
                >
                  <strong>{b.name}</strong>
                  <span className="muted small">{b.category}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Design style</span>
            <StylePicker value={styleId} onChange={setStyleId} />
          </div>
          <div className="row gap wrap">
            <label className="field grow">
              <span>Slides: {count}</span>
              <input type="range" min={3} max={15} value={count} onChange={(e) => setCount(Number(e.target.value))} />
            </label>
            <label className="field">
              <span>Size</span>
              <select className="tb-select" value={size} onChange={(e) => setSize(e.target.value as SizeKey)}>
                {(Object.keys(SLIDE_SIZES) as SizeKey[]).map((k) => (
                  <option key={k} value={k}>{SLIDE_SIZES[k].label}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
            Add animations and transitions
          </label>
        </div>
        <aside className="preview-side">
          <div className="preview-big">
            <SlideThumb deck={preview} slide={preview.slides[0]} width={360} />
          </div>
          <div className="gen-kinds muted small">{kinds.map((k, i) => <span key={i}>{i + 1}. {k}</span>)}</div>
          <div className="row gap">
            <button className="btn" onClick={surprise} title="Random type and style">
              <Icon name="sparkle" /> Surprise me
            </button>
            <button className="btn primary grow" disabled={busy} onClick={() => void generate()}>
              <Icon name="wand" /> {busy ? 'Generating…' : 'Generate'}
            </button>
          </div>
          <p className="muted small">Everything is editable afterwards. Writing topic-specific text with AI comes in a later update.</p>
        </aside>
      </div>
    </Modal>
  );
}
