import { useEffect, useState } from 'react';
import { getCurrentSlide, useEditor } from '../store/editorStore';
import { db } from '../storage/db';
import { startAutosave } from '../storage/autosave';
import { startDriveSync } from '../cloud/driveActions';
import { migrate } from '../model/migrations';
import { navigate } from '../app/router';
import { useShortcuts } from '../keyboard/useShortcuts';
import { TopBar } from './TopBar';
import { LeftPanel } from './panels/LeftPanel';
import { ContextToolbar } from './toolbar/ContextToolbar';
import { SlideCanvas } from './canvas/SlideCanvas';
import { SlideSorter, SlideStrip } from './slides/SlideStrip';
import { BottomBar } from './BottomBar';
import { ContextMenuHost } from '../ui/ContextMenu';
import { SlideShow } from '../present/SlideShow';
import { NoticeBar } from './NoticeBar';
import { ChartEditorHost } from './objects/ChartEditor';
import { ToolsHost } from './tools/Tools';
import { ResizeBrandHost } from './tools/ResizeBrand';
import { MasterBanner, MasterStrip } from './slides/MasterStrip';
import { RehearsalDialog } from '../present/PresentMenu';
import { CommentsDrawer } from './comments/Comments';
import { ensureDeckFonts } from '../fonts/googleFonts';
import { OutlineView } from './slides/OutlineView';
import { NotesAiButton } from '../ai/NotesAiButton';
import { BgStatus } from '../ai/bg/BgStatus';
import { SelectionPane } from './panels/SelectionPane';
import { useViewOptions } from './viewOptions';

export function Editor({ deckId }: { deckId: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const view = useEditor((s) => s.view);
  const hasDeck = useEditor((s) => s.deck !== null);
  const presenting = useEditor((s) => s.presenting);
  const [notesOpen, setNotesOpen] = useState(false);
  const selectionPane = useViewOptions((s) => s.selectionPane);
  useShortcuts();

  useEffect(() => {
    let stop: (() => void) | undefined;
    let alive = true;
    db.decks.get(deckId).then((raw) => {
      if (!alive) return;
      if (!raw) return setState('missing');
      const deck = migrate(raw);
      ensureDeckFonts(deck);
      useEditor.getState().load(deck);
      const stopLocal = startAutosave();
      const stopDrive = startDriveSync();
      stop = () => {
        stopDrive();
        stopLocal();
      };
      setState('ready');
    });
    return () => {
      alive = false;
      stop?.();
      useEditor.getState().close();
    };
  }, [deckId]);

  if (state === 'loading' || (state === 'ready' && !hasDeck)) return <div className="center-msg">Opening presentation…</div>;
  if (state === 'missing')
    return (
      <div className="center-msg">
        <p>This presentation isn't in this browser.</p>
        <button className="btn primary" onClick={() => navigate({ name: 'home' })}>Go to your presentations</button>
      </div>
    );

  return (
    <div className="editor">
      <TopBar />
      <div className="editor-main">
        <LeftPanel />
        <main className="workspace">
          {view === 'normal' || view === 'master' ? (
            <>
              {view === 'master' && <MasterBanner />}
              <ContextToolbar />
              <SlideCanvas />
              {notesOpen && view === 'normal' && <NotesPane />}
              {view === 'master' ? <MasterStrip /> : <SlideStrip />}
            </>
          ) : view === 'outline' ? (
            <OutlineView />
          ) : (
            <SlideSorter />
          )}
        </main>
        {selectionPane && (view === 'normal' || view === 'master') && <SelectionPane />}
        <CommentsDrawer />
      </div>
      <BottomBar notesOpen={notesOpen} onToggleNotes={() => setNotesOpen((o) => !o)} />
      <ContextMenuHost />
      <NoticeBar />
      <ChartEditorHost />
      <ToolsHost />
      <ResizeBrandHost />
      <RehearsalDialog />
      <BgStatus />
      {presenting && <SlideShow key={presenting.from} />}
    </div>
  );
}

function NotesPane() {
  const slide = useEditor(getCurrentSlide);
  if (!slide) return null;
  return (
    <div className="notes-pane">
      <NotesAiButton />
      <textarea
        key={slide.id}
        aria-label="Speaker notes"
        placeholder="Click to add speaker notes"
        value={slide.notes}
        onChange={(e) => {
          const notes = e.target.value;
          useEditor.getState().update(
            (d) => {
              const s = d.slides.find((x) => x.id === slide.id);
              if (s) s.notes = notes;
            },
            { key: `notes-${slide.id}` },
          );
        }}
      />
    </div>
  );
}
