import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useEditor } from '../store/editorStore';
import { migrate } from '../model/migrations';
import { SlideShow } from '../present/SlideShow';
import { SlideThumb } from '../render/SlideView';
import { ensureDeckFonts } from '../fonts/googleFonts';
import type { Presentation } from '../model/types';
import '../styles/global.css';

/**
 * The standalone player inside an exported .html file. The deck (with pictures inlined as
 * data URLs) is embedded in a <script type="application/json" id="slidecraft-deck"> tag.
 */
function readDeck(): Presentation | null {
  const el = document.getElementById('slidecraft-deck');
  if (!el?.textContent) return null;
  try {
    return migrate(JSON.parse(el.textContent));
  } catch {
    return null;
  }
}

function Player({ deck }: { deck: Presentation }) {
  const presenting = useEditor((s) => s.presenting);
  useEffect(() => {
    document.title = deck.title;
  }, [deck.title]);
  if (presenting) return <SlideShow />;
  const first = deck.slides.find((s) => !s.hidden) ?? deck.slides[0];
  return (
    <div className="player-cover">
      <div className="player-card">
        {first && <SlideThumb deck={deck} slide={first} width={Math.min(720, window.innerWidth - 48)} />}
        <h1>{deck.title}</h1>
        <p className="muted">{deck.slides.filter((s) => !s.hidden).length} slides · click, Space or → to advance · Esc to stop</p>
        <button className="btn primary player-play" autoFocus onClick={() => useEditor.getState().present(false)}>
          ▶ Play presentation
        </button>
        <p className="muted small">Made with SlideCraft</p>
      </div>
    </div>
  );
}

const deck = readDeck();
const root = createRoot(document.getElementById('root')!);
if (!deck) root.render(<div className="center-msg">This presentation file is damaged.</div>);
else {
  ensureDeckFonts(deck);
  useEditor.getState().load(deck);
  root.render(
    <StrictMode>
      <Player deck={deck} />
    </StrictMode>,
  );
}
