import { useMemo, useState } from 'react';
import { CATEGORIES, type Category } from '../blueprints';
import { previewDeck, searchTemplates, type TemplateEntry } from '../gallery';
import { SlideThumb } from '../../render/SlideView';
import { Icon } from '../../ui/Icon';

/** Canva-style template browser: search, category chips and a card grid. */
export function TemplateGallery({ onPick, compact }: { onPick: (t: TemplateEntry) => void; compact?: boolean }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'All'>('All');
  const results = useMemo(() => searchTemplates(query, category), [query, category]);

  return (
    <div className={`gallery ${compact ? 'compact' : ''}`}>
      <label className="gallery-search">
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Search templates (e.g. pitch, lesson, report)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search templates"
        />
      </label>
      <div className="chips" role="tablist" aria-label="Template categories">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <button key={c} role="tab" aria-selected={category === c} className={`chip ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>
      {results.length === 0 ? (
        <p className="muted">No templates match “{query}”. Try another word, or generate one.</p>
      ) : (
        <div className="template-grid">
          {results.map((t) => (
            <TemplateCard key={t.id} t={t} onPick={() => onPick(t)} width={compact ? 130 : 260} />
          ))}
        </div>
      )}
    </div>
  );
}

function TemplateCard({ t, onPick, width }: { t: TemplateEntry; onPick: () => void; width: number }) {
  const deck = previewDeck(t.blueprintId, t.styleId);
  return (
    <button className="template-card" onClick={onPick} title={`${t.name} · ${t.styleName}`}>
      <span className="template-thumb">
        <SlideThumb deck={deck} slide={deck.slides[0]} width={width} />
      </span>
      <span className="template-meta">
        <span className="template-name">{t.name}</span>
        <span className="muted small">
          {t.styleName} · {t.slideCount} slides
        </span>
      </span>
    </button>
  );
}
