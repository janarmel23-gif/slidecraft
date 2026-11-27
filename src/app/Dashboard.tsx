import { useEffect, useRef, useState } from 'react';
import { db } from '../storage/db';
import { createPresentation, SLIDE_SIZES, uid } from '../model/factories';
import { migrate } from '../model/migrations';
import type { Presentation } from '../model/types';
import { SlideThumb } from '../render/SlideView';
import { navigate } from './router';
import { importProjectFile } from '../io/projectFile';
import { Icon } from '../ui/Icon';
import { TemplateGallery } from '../templates/ui/TemplateGallery';
import { GenerateDialog, TemplatePreview } from '../templates/ui/TemplateDialogs';
import type { TemplateEntry } from '../templates/gallery';

type SizeKey = keyof typeof SLIDE_SIZES;

export function Dashboard() {
  const [decks, setDecks] = useState<Presentation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewing, setPreviewing] = useState<TemplateEntry | null>(null);
  const [generating, setGenerating] = useState(false);

  const refresh = async () => {
    const all = await db.decks.orderBy('updatedAt').reverse().toArray();
    setDecks(
      all.flatMap((d) => {
        try {
          return [migrate(d)];
        } catch {
          return [];
        }
      }),
    );
  };

  useEffect(() => {
    document.title = 'SlideCraft';
    void refresh();
  }, []);

  const create = async (size: SizeKey) => {
    const { w, h } = SLIDE_SIZES[size];
    const deck = createPresentation({ size: { w, h } });
    await db.decks.put(deck);
    navigate({ name: 'edit', id: deck.id });
  };

  const duplicate = async (deck: Presentation) => {
    const now = Date.now();
    await db.decks.put({ ...structuredClone(deck), id: uid(), title: `${deck.title} (copy)`, createdAt: now, updatedAt: now });
    void refresh();
  };

  const rename = async (deck: Presentation) => {
    const title = window.prompt('Rename presentation', deck.title)?.trim();
    if (!title) return;
    await db.decks.put({ ...deck, title, updatedAt: Date.now() });
    void refresh();
  };

  const remove = async (deck: Presentation) => {
    if (!window.confirm(`Delete "${deck.title}"? This can't be undone.`)) return;
    await db.decks.delete(deck.id);
    void refresh();
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const deck = await importProjectFile(file);
      navigate({ name: 'edit', id: deck.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed');
    }
  };

  return (
    <div className="dash">
      <header className="dash-header">
        <div className="brand">
          <img src="./favicon.svg" alt="" width={32} height={32} />
          <span>SlideCraft</span>
        </div>
        <button className="btn ghost light" onClick={() => fileRef.current?.click()}>
          <Icon name="upload" /> Open project file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </header>

      <section className="dash-hero">
        <h1>What will you present today?</h1>
        <p>Start blank, pick a template, or generate a full deck in seconds. Everything saves in this browser.</p>
        <div className="size-cards">
          {(Object.keys(SLIDE_SIZES) as SizeKey[]).map((key) => {
            const s = SLIDE_SIZES[key];
            const ratio = s.w / s.h;
            return (
              <button key={key} className="size-card" onClick={() => void create(key)}>
                <div className="size-shape" style={{ width: ratio >= 1 ? 72 : 72 * ratio, height: ratio >= 1 ? 72 / ratio : 72 }} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
        <button className="btn generate-cta" onClick={() => setGenerating(true)}>
          <Icon name="wand" /> Generate a presentation
        </button>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="dash-list">
        <h2>Templates</h2>
        <TemplateGallery onPick={setPreviewing} />
      </section>
      {previewing && <TemplatePreview entry={previewing} onClose={() => setPreviewing(null)} />}
      {generating && <GenerateDialog onClose={() => setGenerating(false)} />}

      <section className="dash-list">
        <h2>Your presentations</h2>
        {decks === null ? (
          <p className="muted">Loading…</p>
        ) : decks.length === 0 ? (
          <p className="muted">No presentations yet. Create one above.</p>
        ) : (
          <div className="deck-grid">
            {decks.map((deck) => (
              <div key={deck.id} className="deck-card">
                <button className="deck-open" onClick={() => navigate({ name: 'edit', id: deck.id })}>
                  {deck.slides[0] && <SlideThumb deck={deck} slide={deck.slides[0]} width={260} />}
                </button>
                <div className="deck-meta">
                  <div>
                    <div className="deck-title" title={deck.title}>{deck.title}</div>
                    <div className="muted small">
                      {deck.slides.length} slide{deck.slides.length === 1 ? '' : 's'} · {new Date(deck.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="deck-actions">
                    <button className="icon-btn" title="Rename" onClick={() => void rename(deck)}><Icon name="edit" /></button>
                    <button className="icon-btn" title="Duplicate" onClick={() => void duplicate(deck)}><Icon name="copy" /></button>
                    <button className="icon-btn danger" title="Delete" onClick={() => void remove(deck)}><Icon name="trash" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
