import { useMemo, useState } from 'react';
import { Modal } from '../../ui/Modal';
import { Icon } from '../../ui/Icon';
import { SlideThumb } from '../../render/SlideView';
import { BLUEPRINTS, getBlueprint } from '../blueprints';
import { STYLES, type DesignStyle } from '../styles';
import { generateDeck, pickSlides } from '../generator';
import { defaultLevel, previewEntry, type TemplateEntry } from '../gallery';
import { buildDesign } from '../designs/catalog';
import { getLevel, LEVELS, SUBJECTS, levelRange, type LevelId, type Subject } from '../levels';
import { SLIDE_SIZES } from '../../model/factories';
import { db } from '../../storage/db';
import { navigate } from '../../app/router';
import type { Presentation } from '../../model/types';
import { AiKeyField } from '../../ai/AiKeyField';
import { useClaudeKey } from '../../ai/claude';
import { EnginePicker } from '../../ai/AiPanel';
import { useEngine } from '../../ai/local/engine';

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

/** Grade-level selector for teaching decks. */
function LevelPicker({ value, onChange, allowed }: { value: LevelId | undefined; onChange: (l: LevelId | undefined) => void; allowed?: LevelId[] }) {
  const options = LEVELS.filter((l) => !allowed || allowed.includes(l.id));
  return (
    <div className="level-picker" role="radiogroup" aria-label="Grade level">
      {!allowed && (
        <button role="radio" aria-checked={!value} className={`level-opt ${!value ? 'active' : ''}`} onClick={() => onChange(undefined)}>
          <strong>Any</strong>
          <span className="muted small">Not for a class</span>
        </button>
      )}
      {options.map((l) => (
        <button key={l.id} role="radio" aria-checked={value === l.id} className={`level-opt ${value === l.id ? 'active' : ''}`} title={l.ages} onClick={() => onChange(l.id)}>
          <strong>{l.label}</strong>
          <span className="muted small">{l.grades}</span>
        </button>
      ))}
    </div>
  );
}

/** Preview a gallery template, recolour it with any style, then use it. */
export function TemplatePreview({ entry, level: initialLevel, onClose }: { entry: TemplateEntry; level?: LevelId; onClose: () => void }) {
  const [styleId, setStyleId] = useState(entry.styleId);
  const isDesign = !!entry.designId;
  const [level, setLevel] = useState<LevelId | undefined>(initialLevel ?? (isDesign ? undefined : defaultLevel(entry.blueprintId)));
  const [animate, setAnimate] = useState(!isDesign || !!entry.video);
  const [busy, setBusy] = useState(false);
  const deck = previewEntry(entry, styleId, level);
  const unit = entry.group === 'Presentation' ? 'Slide' : entry.video ? 'Scene' : 'Page';
  const [active, setActive] = useState(0);
  const slide = deck.slides[Math.min(active, deck.slides.length - 1)];

  const use = async () => {
    setBusy(true);
    await openNewDeck(isDesign ? buildDesign(entry.designId!, styleId, { animate }) : generateDeck({ blueprintId: entry.blueprintId, styleId, animate, level }));
  };

  return (
    <Modal title={`${entry.name}${entry.formatName ? ` · ${entry.formatName}` : ''}`} onClose={onClose} wide>
      <div className="preview-layout">
        <div className="preview-main">
          <div className="preview-big">
            <SlideThumb deck={deck} slide={slide} width={Math.min(620, Math.round((460 * deck.size.w) / deck.size.h))} />
          </div>
          <div className="preview-strip">
            {deck.slides.map((s, i) => (
              <button key={s.id} className={`preview-mini ${i === active ? 'active' : ''}`} onClick={() => setActive(i)} aria-label={`${unit} ${i + 1}`}>
                <SlideThumb deck={deck} slide={s} width={Math.min(96, Math.round((72 * deck.size.w) / deck.size.h))} />
              </button>
            ))}
          </div>
        </div>
        <aside className="preview-side">
          <p className="muted">{entry.description}</p>
          {entry.size && (
            <p className="muted small">
              {entry.formatName} · {entry.size.w} × {entry.size.h} px · {deck.slides.length} {unit.toLowerCase()}
              {deck.slides.length === 1 ? '' : 's'}
              {entry.video ? ' · plays like a video in the slide show (Autoplay to loop)' : ''}
              {entry.group === 'Website' ? ' · share it with Download → Web page' : ''}
            </p>
          )}
          {entry.levels?.length ? (
            <>
              <h3>Grade level</h3>
              <LevelPicker value={level} onChange={setLevel} allowed={entry.levels} />
            </>
          ) : null}
          <h3>Style</h3>
          <StylePicker value={styleId} onChange={setStyleId} />
          <label className="check">
            <input type="checkbox" checked={animate} onChange={(e) => setAnimate(e.target.checked)} />
            {entry.video ? 'Include scene animations and timings' : 'Include animations and transitions'}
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
 * Works offline; optionally Claude writes real, topic-specific content (user's own API key).
 */
export function GenerateDialog({ onClose, initialBlueprint }: { onClose: () => void; initialBlueprint?: string }) {
  const [topic, setTopic] = useState('');
  const [blueprintId, setBlueprintId] = useState(initialBlueprint ?? BLUEPRINTS[0].id);
  const [styleId, setStyleId] = useState('aurora');
  const bp = getBlueprint(blueprintId);
  const [count, setCount] = useState(bp.slides.length);
  const [animate, setAnimate] = useState(true);
  const [size, setSize] = useState<SizeKey>('widescreen');
  const [level, setLevel] = useState<LevelId | undefined>(undefined);
  const [subject, setSubject] = useState<Subject | 'all'>('all');
  const pickLevel = (l: LevelId | undefined) => {
    setLevel(l);
    // Suggest a style that suits the age group.
    const lv = getLevel(l);
    if (lv) setStyleId(lv.styles[0]);
    if (lv && bp.levels && !bp.levels.includes(lv.id)) {
      const fit = BLUEPRINTS.find((b) => b.category === 'Teaching' && b.levels?.includes(lv.id));
      if (fit) {
        setBlueprintId(fit.id);
        setCount(fit.slides.length);
      }
    }
  };
  const [busy, setBusy] = useState(false);
  const hasKey = useClaudeKey((s) => !!s.key);
  const [useAi, setUseAi] = useState(false);
  const [language, setLanguage] = useState('English');
  const [instructions, setInstructions] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiSource, setAiSource] = useState<'builtin' | 'claude'>('builtin');
  const [aiProgress, setAiProgress] = useState('');
  const aiLoading = useEngine((s) => s.loading);

  const preview = useMemo(
    () => generateDeck({ blueprintId, styleId, topic, slideCount: count, animate: false, level, size: { w: SLIDE_SIZES[size].w, h: SLIDE_SIZES[size].h } }),
    [blueprintId, styleId, topic, count, size, level],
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
    setAiError('');
    const { w, h } = SLIDE_SIZES[size];
    const base = { blueprintId, styleId, topic, slideCount: count, animate, level, size: { w, h } };
    if (!useAi) return openNewDeck(generateDeck(base));
    const lv = getLevel(level);
    const req = {
      topic: topic.trim() || bp.defaultTopic,
      audience: lv ? `${lv.label} (${lv.grades}, ${lv.ages})` : bp.category === 'Teaching' ? 'Students' : 'A general audience',
      language,
      instructions: instructions.trim() || undefined,
      specs: pickSlides(bp, count),
    };
    try {
      if (aiSource === 'builtin') {
        const { writeLessonLocal } = await import('../../ai/local/tasks');
        const { specs, notes } = await writeLessonLocal(req, useEngine.getState().engine, (i, n) => setAiProgress(i < n ? `Writing slide ${i + 1} of ${n}…` : 'Building the deck…'));
        await openNewDeck(generateDeck({ ...base, specs, notes }));
      } else {
        setAiProgress('Claude is writing…');
        const { writeLesson } = await import('../../ai/lessonWriter');
        const { specs, notes } = await writeLesson(req);
        await openNewDeck(generateDeck({ ...base, specs, notes }));
      }
    } catch (e) {
      const { friendlyError } = await import('../../ai/claude');
      setAiError(aiSource === 'claude' ? await friendlyError(e) : e instanceof Error ? e.message : String(e));
      setAiProgress('');
      setBusy(false);
    }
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
            <span>Grade level (for teaching)</span>
            <LevelPicker value={level} onChange={pickLevel} />
          </div>
          <div className="field">
            <span>Presentation type</span>
            <div className="chips compact-chips" role="tablist" aria-label="Subject">
              <button role="tab" aria-selected={subject === 'all'} className={`chip small ${subject === 'all' ? 'active' : ''}`} onClick={() => setSubject('all')}>All</button>
              {SUBJECTS.map((sub) => (
                <button key={sub.id} role="tab" aria-selected={subject === sub.id} className={`chip small ${subject === sub.id ? 'active' : ''}`} onClick={() => setSubject(sub.id)}>
                  {sub.icon} {sub.id}
                </button>
              ))}
            </div>
            <div className="bp-grid">
              {BLUEPRINTS.filter((b) => (!level || !b.levels || b.levels.includes(level)) && (subject === 'all' || b.subject === subject)).map((b) => (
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
                  <span className="muted small">{b.subject ?? b.category}{b.levels ? ` · ${levelRange(b.levels)}` : ''}</span>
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
          <div className={`ai-box ${useAi ? 'on' : ''}`}>
            <label className="check">
              <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
              <strong>✨ Write real content with AI</strong>
              <span className="muted small">Free, built-in AI writes facts, quiz questions, key words and speaker notes</span>
            </label>
            {useAi && (
              <>
                <div className="seg two" role="radiogroup" aria-label="AI source">
                  <button role="radio" aria-checked={aiSource === 'builtin'} className={aiSource === 'builtin' ? 'active' : ''} onClick={() => setAiSource('builtin')}>Built-in AI (free, on this device)</button>
                  <button role="radio" aria-checked={aiSource === 'claude'} className={aiSource === 'claude' ? 'active' : ''} onClick={() => setAiSource('claude')}>Claude (your API key)</button>
                </div>
                {aiSource === 'builtin' ? <EnginePicker compact /> : <AiKeyField />}
                <div className="row gap wrap">
                  <label className="field">
                    <span>Language</span>
                    <input list="ai-languages" value={language} onChange={(e) => setLanguage(e.target.value)} />
                    <datalist id="ai-languages">
                      {['English', 'Filipino', 'Spanish', 'French', 'Portuguese', 'Indonesian', 'Japanese', 'Chinese', 'Arabic', 'Hindi'].map((l) => <option key={l} value={l} />)}
                    </datalist>
                  </label>
                  <label className="field grow">
                    <span>Extra instructions (optional)</span>
                    <input value={instructions} maxLength={300} placeholder="e.g. use Philippine examples; focus on evaporation" onChange={(e) => setInstructions(e.target.value)} />
                  </label>
                </div>
              </>
            )}
            {aiError && <p className="error small" role="alert">{aiError}</p>}
          </div>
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
            <button className="btn primary grow" disabled={busy || (useAi && aiSource === 'claude' && !hasKey)} onClick={() => void generate()}>
              <Icon name="wand" /> {busy ? (useAi ? (aiLoading != null ? `Loading AI ${aiLoading}%` : aiProgress || 'Writing…') : 'Generating…') : useAi ? 'Generate with AI' : 'Generate'}
            </button>
          </div>
          <p className="muted small">Everything is editable afterwards.{useAi ? (aiSource === 'builtin' ? ' The first run downloads the AI model once; writing takes about 5–20 seconds per slide.' : ' AI writing usually takes 20–60 seconds.') : ''}</p>
        </aside>
      </div>
    </Modal>
  );
}
