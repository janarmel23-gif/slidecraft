import { useEffect, useRef, useState } from 'react';
import { db } from '../storage/db';
import { createPresentation, uid } from '../model/factories';
import { migrate } from '../model/migrations';
import type { Presentation } from '../model/types';
import { SlideThumb } from '../render/SlideView';
import { navigate, type Route } from './router';
import { scrollToSection } from '../shell/scroll';
import { ACCEPT_UPLOADS, importFile } from '../io/pptx/browser';
import { useGoogle } from '../cloud/google';
import { DriveFilesDialog, GoogleAccount, GoogleG } from '../cloud/ui/GoogleAccount';
import { LanguagePicker } from '../i18n/LanguagePicker';
import { Icon } from '../ui/Icon';
import { TemplateGallery } from '../templates/ui/TemplateGallery';
import { GenerateDialog, TemplatePreview } from '../templates/ui/TemplateDialogs';
import type { TemplateEntry } from '../templates/gallery';
import type { LevelId } from '../templates/levels';
import { FORMAT_GROUPS, formatLabel, formatsIn, type DesignFormat, type FormatGroup } from '../templates/designs/formats';

export function Dashboard({ route }: { route: Route }) {
  const [decks, setDecks] = useState<Presentation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewing, setPreviewing] = useState<{ entry: TemplateEntry; level?: LevelId } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const googleUser = useGoogle((s) => s.user);
  const [importing, setImporting] = useState<string | null>(null);
  const [group, setGroup] = useState<FormatGroup>('Presentation');
  const [galleryGroup, setGalleryGroup] = useState<FormatGroup | 'All'>('All');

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

  // Sidebar and All tools links: #/templates, #/designs, #/create/Print.
  const section = route.name === 'home' ? route.section : undefined;
  const loaded = decks !== null;
  useEffect(() => {
    if (loaded) scrollToSection(section);
  }, [section, loaded]);
  const wanted = route.name === 'create' ? FORMAT_GROUPS.find((g) => g.id === route.id)?.id : undefined;
  const [applied, setApplied] = useState<FormatGroup>();
  if (wanted !== applied) {
    setApplied(wanted);
    if (wanted) {
      setGroup(wanted);
      setGalleryGroup(wanted);
    }
  }

  const create = async (fmt: DesignFormat) => {
    const deck = createPresentation({ size: { w: fmt.w, h: fmt.h }, title: fmt.group === 'Presentation' ? undefined : `Untitled ${fmt.name}` });
    await db.decks.put(deck);
    navigate({ name: 'edit', id: deck.id });
  };

  const duplicate = async (deck: Presentation) => {
    const now = Date.now();
    await db.decks.put({ ...structuredClone(deck), id: uid(), title: `${deck.title} (copy)`, createdAt: now, updatedAt: now, drive: undefined });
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
    setImporting(file.name);
    try {
      const deck = await importFile(file);
      navigate({ name: 'edit', id: deck.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import failed');
    } finally {
      setImporting(null);
    }
  };

  return (
    <div
      className={`dash ${dragging ? 'dragging' : ''}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => e.currentTarget === e.target && setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void onImport(e.dataTransfer.files[0]);
      }}
    >
      {dragging && <div className="drop-overlay">Drop a PowerPoint (.pptx) or project file to open it</div>}
      {importing && <div className="drop-overlay busy">Opening {importing}…</div>}
      <header className="dash-header">
        <div className="brand">
          <img src="./favicon.svg" alt="" width={32} height={32} />
          <span>SlideCraft</span>
        </div>
        <div className="row gap">
          <button className="btn ghost light" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" /> Upload PowerPoint
          </button>
          <LanguagePicker light />
          <GoogleAccount light />
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT_UPLOADS}
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </header>

      <section className="dash-hero">
        <h1>What will you design today?</h1>
        <p>Presentations, social posts, videos, print, docs, boards, sheets, code, websites, emails and photos. Start blank, pick a template, or generate a deck. Everything saves in this browser.</p>
        <div className="chips create-groups" role="tablist" aria-label="Create a design">
          {FORMAT_GROUPS.map((g) => (
            <button
              key={g.id}
              role="tab"
              aria-selected={group === g.id}
              title={g.blurb}
              className={`chip ${group === g.id ? 'active' : ''}`}
              onClick={() => {
                setGroup(g.id);
                setGalleryGroup(g.id);
              }}
            >
              {g.icon} {g.id}
            </button>
          ))}
        </div>
        <div className="size-cards">
          {formatsIn(group).map((fmt) => {
            const ratio = fmt.w / fmt.h;
            return (
              <button key={fmt.id} className="size-card" onClick={() => void create(fmt)} title={`New blank ${fmt.name} (${fmt.w} × ${fmt.h} px)`}>
                <div className="size-shape" style={{ width: ratio >= 1 ? 72 : 72 * ratio, height: ratio >= 1 ? 72 / ratio : 72 }} />
                <span>{fmt.name}</span>
                <span className="muted small">{formatLabel(fmt)}</span>
              </button>
            );
          })}
        </div>
        <div className="hero-actions">
          <button className="btn generate-cta" onClick={() => setGenerating(true)}>
            <Icon name="wand" /> Generate a presentation
          </button>
          <button className="btn upload-cta" onClick={() => fileRef.current?.click()}>
            <Icon name="upload" /> Upload a PowerPoint (.pptx)
          </button>
          {googleUser && (
            <button className="btn upload-cta" onClick={() => setDriveOpen(true)}>
              <GoogleG /> Open from Google Drive
            </button>
          )}
        </div>
        <p className="muted small">Tip: you can also drag a .pptx file anywhere on this page.</p>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="dash-list" id="dash-templates">
        <h2>Templates</h2>
        <TemplateGallery group={galleryGroup} onGroupChange={setGalleryGroup} onPick={(entry, level) => setPreviewing({ entry, level })} />
      </section>
      {previewing && <TemplatePreview entry={previewing.entry} level={previewing.level} onClose={() => setPreviewing(null)} />}
      {generating && <GenerateDialog onClose={() => setGenerating(false)} />}
      {driveOpen && <DriveFilesDialog onClose={() => setDriveOpen(false)} />}

      <section className="dash-list" id="dash-designs">
        <h2>Your designs</h2>
        {decks === null ? (
          <p className="muted">Loading…</p>
        ) : decks.length === 0 ? (
          <p className="muted">No designs yet. Create one above.</p>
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

      <footer className="dash-footer">Developed by: Jan Armel Java Ajeno</footer>
    </div>
  );
}
