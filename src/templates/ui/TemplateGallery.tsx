import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, type Category } from '../blueprints';
import { pageCount, previewEntry, searchTemplates, type TemplateEntry } from '../gallery';
import { LEVELS, SUBJECTS, levelRange, type LevelId, type Subject } from '../levels';
import { FORMAT_GROUPS, formatsIn, type FormatGroup } from '../designs/formats';
import { SlideThumb } from '../../render/SlideView';
import { Icon } from '../../ui/Icon';

export type PickTemplate = (t: TemplateEntry, level?: LevelId) => void;

/**
 * Canva-style template browser: search, design-type tabs (Presentation, Social Media, Print…),
 * format chips, category / grade-level / subject chips and a card grid.
 * `group` can be controlled by the parent (the dashboard's "Create a design" picker).
 */
export function TemplateGallery({
  onPick,
  compact,
  group: groupProp,
  onGroupChange,
}: {
  onPick: PickTemplate;
  compact?: boolean;
  group?: FormatGroup | 'All';
  onGroupChange?: (g: FormatGroup | 'All') => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'All'>('All');
  const [level, setLevel] = useState<LevelId | 'all'>('all');
  const [subject, setSubject] = useState<Subject | 'all'>('all');
  const [ownGroup, setOwnGroup] = useState<FormatGroup | 'All'>('All');
  const [formatId, setFormatId] = useState<string>('all');
  const group = groupProp ?? ownGroup;
  const setGroup = (g: FormatGroup | 'All') => {
    setFormatId('all');
    if (g !== 'All' && g !== 'Presentation') {
      setLevel('all');
      setSubject('all');
    }
    setOwnGroup(g);
    onGroupChange?.(g);
  };
  const results = useMemo(() => searchTemplates(query, category, level, subject, group, formatId), [query, category, level, subject, group, formatId]);
  const decks = group === 'All' || group === 'Presentation';
  const showSubjects = decks && (category === 'All' || category === 'Teaching');
  const showLevels = decks && (category === 'All' || category === 'Teaching' || category === 'Education');
  const formats = group !== 'All' ? formatsIn(group) : [];

  return (
    <div className={`gallery ${compact ? 'compact' : ''}`}>
      <label className="gallery-search">
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Search templates (e.g. flyer, instagram, resume, budget, phonics)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search templates"
        />
      </label>
      <div className="chips group-tabs" role="tablist" aria-label="Design type">
        <button role="tab" aria-selected={group === 'All'} className={`chip ${group === 'All' ? 'active' : ''}`} onClick={() => setGroup('All')}>
          All designs
        </button>
        {FORMAT_GROUPS.map((g) => (
          <button key={g.id} role="tab" aria-selected={group === g.id} title={g.blurb} className={`chip ${group === g.id ? 'active' : ''}`} onClick={() => setGroup(g.id)}>
            {g.icon} {g.id}
          </button>
        ))}
      </div>
      {formats.length > 1 && (
        <div className="chips levels" role="tablist" aria-label="Format">
          <button role="tab" aria-selected={formatId === 'all'} className={`chip small ${formatId === 'all' ? 'active' : ''}`} onClick={() => setFormatId('all')}>
            All formats
          </button>
          {formats.map((f) => (
            <button key={f.id} role="tab" aria-selected={formatId === f.id} className={`chip small ${formatId === f.id ? 'active' : ''}`} onClick={() => setFormatId(f.id)}>
              {f.name}
            </button>
          ))}
        </div>
      )}
      {decks && (
        <div className="chips" role="tablist" aria-label="Template categories">
          {(['All', ...CATEGORIES] as const).map((c) => (
            <button key={c} role="tab" aria-selected={category === c} className={`chip small ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
              {c === 'All' ? 'All categories' : c === 'Teaching' ? '🍎 Teaching' : c}
            </button>
          ))}
        </div>
      )}
      {showLevels && (
        <div className="chips levels" role="tablist" aria-label="Grade level">
          <button role="tab" aria-selected={level === 'all'} className={`chip small ${level === 'all' ? 'active' : ''}`} onClick={() => setLevel('all')}>
            All levels
          </button>
          {LEVELS.map((l) => (
            <button key={l.id} role="tab" aria-selected={level === l.id} title={l.ages} className={`chip small ${level === l.id ? 'active' : ''}`} onClick={() => setLevel(l.id)}>
              {l.label} <span className="muted">· {l.grades.replace('Grades ', '')}</span>
            </button>
          ))}
        </div>
      )}
      {showSubjects && (
        <div className="chips levels" role="tablist" aria-label="Subject">
          <button role="tab" aria-selected={subject === 'all'} className={`chip small ${subject === 'all' ? 'active' : ''}`} onClick={() => setSubject('all')}>
            All subjects
          </button>
          {SUBJECTS.map((sub) => (
            <button key={sub.id} role="tab" aria-selected={subject === sub.id} className={`chip small ${subject === sub.id ? 'active' : ''}`} onClick={() => setSubject(sub.id)}>
              {sub.icon} {sub.id}
            </button>
          ))}
        </div>
      )}
      <p className="muted small gallery-count">{results.length} template{results.length === 1 ? '' : 's'}</p>
      {results.length === 0 ? (
        <p className="muted">No templates match. Try another word, format or level, or generate one.</p>
      ) : (
        <div className="template-grid">
          {results.map((t) => (
            <TemplateCard key={t.id} t={t} level={level === 'all' ? undefined : level} onPick={() => onPick(t, level === 'all' ? undefined : level)} width={compact ? 130 : 260} />
          ))}
        </div>
      )}
    </div>
  );
}

/** The element's rendered width (so thumbnails fill their grid cell exactly). */
function useWidth(fallback: number) {
  const ref = useRef<HTMLButtonElement>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => el.clientWidth > 0 && setW(Math.round(el.clientWidth));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function TemplateCard({ t, level, onPick, width: fallback }: { t: TemplateEntry; level?: LevelId; onPick: () => void; width: number }) {
  const [ref, width] = useWidth(fallback);
  const deck = previewEntry(t, t.styleId, level);
  const range = levelRange(t.levels);
  const n = pageCount(t);
  const unit = t.group === 'Presentation' ? 'slide' : t.video ? 'scene' : 'page';
  // Tall designs (stories, docs, websites) are shown at a capped height so the grid stays even.
  const aspect = deck.size.h / deck.size.w;
  const maxAspect = 1.25;
  const fit = aspect > maxAspect;
  const thumbW = fit ? Math.round((width * maxAspect) / aspect) : width;
  return (
    <button ref={ref} className="template-card" onClick={onPick} title={`${t.name} · ${t.styleName}${t.formatName ? ` · ${t.formatName}` : ''}${range ? ` · ${range}` : ''}`}>
      <span className={`template-thumb ${fit ? 'fit' : ''}`} style={fit ? { aspectRatio: `1 / ${maxAspect}` } : undefined}>
        <SlideThumb deck={deck} slide={deck.slides[0]} width={thumbW} />
        {range && <span className="level-badge">{range}</span>}
        {t.video && <span className="level-badge video-badge">▶ Video</span>}
      </span>
      <span className="template-meta">
        <span className="template-name">{t.name}</span>
        <span className="muted small">
          {t.formatName ?? t.styleName} · {n} {unit}
          {n === 1 ? '' : 's'}
        </span>
      </span>
    </button>
  );
}
