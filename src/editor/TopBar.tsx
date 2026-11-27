import { useEffect, useState } from 'react';
import { useEditor } from '../store/editorStore';
import { useSaveStatus } from '../storage/autosave';
import { navigate } from '../app/router';
import { downloadBlob, exportProjectFile, safeFilename } from '../io/projectFile';
import { Icon } from '../ui/Icon';

export function TopBar() {
  const title = useEditor((s) => s.deck?.title ?? '');
  const canUndo = useEditor((s) => s.canUndo);
  const canRedo = useEditor((s) => s.canRedo);
  const status = useSaveStatus((s) => s.status);
  const [draft, setDraft] = useState(title);

  useEffect(() => {
    setDraft(title);
    document.title = `${title} · SlideCraft`;
  }, [title]);

  const commitTitle = () => {
    const t = draft.trim() || 'Untitled presentation';
    if (t !== title) useEditor.getState().update((d) => void (d.title = t));
    else setDraft(t);
  };

  const download = async () => {
    const deck = useEditor.getState().deck;
    if (!deck) return;
    downloadBlob(await exportProjectFile(deck), `${safeFilename(deck.title)}.slidecraft.json`);
  };

  return (
    <header className="topbar">
      <button className="tb-home" title="All presentations" onClick={() => navigate({ name: 'home' })}>
        <Icon name="home" />
        <span>Home</span>
      </button>
      <div className="tb-divider" />
      <button className="top-icon" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
        <Icon name="undo" />
      </button>
      <button className="top-icon" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={() => useEditor.getState().redo()}>
        <Icon name="redo" />
      </button>
      <span className={`save-status ${status}`} role="status">
        {status === 'saving' ? 'Saving…' : status === 'error' ? 'Not saved: storage error' : 'All changes saved'}
      </span>
      <input
        className="title-input"
        value={draft}
        aria-label="Presentation title"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitTitle}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setDraft(title);
            (e.target as HTMLInputElement).blur();
          }
        }}
      />
      <div className="tb-spacer" />
      <button className="btn present" title="Slide show from the beginning (F5)" onClick={() => useEditor.getState().present(false)}>
        <Icon name="play" size={14} /> Present
      </button>
      <button className="btn light" title="Download a .slidecraft.json project file you can reopen later" onClick={() => void download()}>
        <Icon name="download" /> Save to file
      </button>
    </header>
  );
}
