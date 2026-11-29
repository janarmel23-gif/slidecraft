import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { saveImageAsset } from '../storage/assets';
import { addImageFromAsset } from '../editor/imageImport';
import { createText } from '../model/factories';
import { creditText, downloadPhoto, getStockKey, searchPhotos, setStockKey, type Provider, type StockPhoto } from './photos';

const PROVIDERS: { id: Provider; label: string; note: string; signup?: string }[] = [
  { id: 'openverse', label: 'Free (Openverse)', note: 'Openly licensed images, no key needed. Credit the author when the license asks for it.' },
  { id: 'pexels', label: 'Pexels', note: 'Free API key from pexels.com/api.', signup: 'https://www.pexels.com/api/' },
  { id: 'unsplash', label: 'Unsplash', note: 'Free access key from unsplash.com/developers.', signup: 'https://unsplash.com/developers' },
];
const IDEAS = ['science lab', 'classroom', 'nature', 'planets', 'animals', 'teamwork', 'city', 'ocean'];

export function PhotosPanel() {
  const [provider, setProvider] = useState<Provider>('openverse');
  const [query, setQuery] = useState('');
  const [photos, setPhotos] = useState<StockPhoto[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState<string | null>(null);
  const [credit, setCredit] = useState(true);
  const [keyDraft, setKeyDraft] = useState('');
  const [, force] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const needsKey = provider !== 'openverse' && !getStockKey(provider);
  const info = PROVIDERS.find((p) => p.id === provider)!;

  const run = async (q: string, p = 1) => {
    if (!q.trim() || needsKey) return;
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setState('loading');
    setError('');
    try {
      const res = await searchPhotos(provider, q, p, ctl.signal);
      setPhotos((prev) => (p === 1 ? res.photos : [...prev, ...res.photos]));
      setMore(res.more);
      setPage(p);
      setState('idle');
    } catch (e) {
      if (ctl.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
      setState('error');
    }
  };
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    setPhotos([]);
    if (query.trim()) void run(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);

  const add = async (p: StockPhoto) => {
    setAdding(p.id);
    setError('');
    try {
      const blob = await downloadPhoto(p);
      const rec = await saveImageAsset(blob, `${p.author} (${p.provider})`);
      addImageFromAsset(rec.id, { w: rec.width ?? p.width, h: rec.height ?? p.height });
      const st = useEditor.getState();
      const imgId = st.selectedIds[0];
      st.updateElements([imgId], (el) => void (el.name = creditText(p)));
      if (credit && st.deck) {
        const img = st.deck.slides.find((s) => s.id === st.currentSlideId)?.elements.find((e) => e.id === imgId);
        if (img) {
          const k = st.deck.size.h / 1080;
          const t = createText(st.deck.theme, {
            name: 'Photo credit',
            html: `<p>${creditText(p).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)}</p>`,
            x: img.x,
            y: Math.min(st.deck.size.h - Math.round(36 * k), img.y + img.h + Math.round(6 * k)),
            w: Math.max(img.w, Math.round(360 * k)),
            h: Math.round(30 * k),
            style: { fontSize: Math.round(16 * k), color: '#6b7280' },
          });
          st.addElement(t);
          st.select([imgId]);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAdding(null);
    }
  };

  return (
    <div className="photos-panel">
      <div className="seg photos-seg" role="tablist" aria-label="Photo source">
        {PROVIDERS.map((p) => (
          <button key={p.id} role="tab" aria-selected={provider === p.id} className={provider === p.id ? 'active' : ''} onClick={() => setProvider(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="muted small">{info.note}</p>
      {needsKey ? (
        <div className="stock-key">
          <label className="field">
            <span>{info.label} API key</span>
            <div className="row gap">
              <input type="password" autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="Paste your key" />
              <button
                className="btn small primary"
                disabled={!keyDraft.trim()}
                onClick={() => {
                  setStockKey(provider as 'pexels' | 'unsplash', keyDraft);
                  setKeyDraft('');
                  force((n) => n + 1);
                }}
              >
                Save
              </button>
            </div>
          </label>
          {info.signup && (
            <a className="small" href={info.signup} target="_blank" rel="noreferrer">Get a free key ↗</a>
          )}
          <p className="muted small">The key is stored only in this browser.</p>
        </div>
      ) : (
        <>
          <form
            className="search-row"
            onSubmit={(e) => {
              e.preventDefault();
              void run(query);
            }}
          >
            <input type="search" value={query} placeholder="Search photos (e.g. volcano)" aria-label="Search photos" onChange={(e) => setQuery(e.target.value)} />
            <button className="btn small primary" type="submit">Search</button>
          </form>
          {!photos.length && state === 'idle' && (
            <div className="chips">
              {IDEAS.map((i) => (
                <button key={i} className="chip small" onClick={() => { setQuery(i); void run(i); }}>{i}</button>
              ))}
            </div>
          )}
          <label className="check small">
            <input type="checkbox" checked={credit} onChange={(e) => setCredit(e.target.checked)} /> Add a photo credit under the picture
          </label>
          {provider !== 'openverse' && (
            <button className="btn small ghost" onClick={() => { setStockKey(provider as 'pexels' | 'unsplash', ''); force((n) => n + 1); }}>
              Remove saved {info.label} key
            </button>
          )}
        </>
      )}
      {error && <p className="error small" role="alert">{error}</p>}
      <div className="photo-grid">
        {photos.map((p) => (
          <button key={p.id} className="photo-thumb" disabled={!!adding} title={`${creditText(p)} — click to add`} onClick={() => void add(p)}>
            <img src={p.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
            {adding === p.id && <span className="photo-busy">Adding…</span>}
            <span className="photo-credit">{p.author}</span>
          </button>
        ))}
      </div>
      {state === 'loading' && <p className="muted small">Searching…</p>}
      {more && state !== 'loading' && (
        <button className="btn small block" onClick={() => void run(query, page + 1)}>Load more</button>
      )}
    </div>
  );
}
