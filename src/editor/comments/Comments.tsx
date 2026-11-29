import { useState } from 'react';
import { create } from 'zustand';
import { getCurrentSlide, isSurfaceId, useEditor } from '../../store/editorStore';
import { uid } from '../../model/factories';
import { Icon } from '../../ui/Icon';
import { useGoogle } from '../../cloud/google';
import type { Comment } from '../../model/types';

export const useComments = create<{ open: boolean; showResolved: boolean }>(() => ({ open: false, showResolved: false }));
export const toggleComments = () => useComments.setState((s) => ({ open: !s.open }));

const NAME_KEY = 'slidecraft.authorName';
function authorName(): string {
  const g = useGoogle.getState().user?.name;
  if (g) return g;
  try {
    return localStorage.getItem(NAME_KEY) || 'You';
  } catch {
    return 'You';
  }
}
const ago = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
};
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export function CommentsButton() {
  const count = useEditor((s) => s.deck?.comments.filter((c) => !c.resolved).length ?? 0);
  const open = useComments((s) => s.open);
  return (
    <button className={`bb-btn ${open ? 'active' : ''}`} aria-pressed={open} onClick={toggleComments} title="Comments">
      💬 Comments{count ? <span className="bb-badge">{count}</span> : null}
    </button>
  );
}

export function CommentsDrawer() {
  const open = useComments((s) => s.open);
  const showResolved = useComments((s) => s.showResolved);
  const deck = useEditor((s) => s.deck);
  const slide = useEditor(getCurrentSlide);
  const selectedId = useEditor((s) => s.selectedIds[0]);
  const [draft, setDraft] = useState('');
  const [name, setName] = useState(authorName);
  const [scope, setScope] = useState<'slide' | 'all'>('slide');
  if (!open || !deck || !slide) return null;
  const onSurface = isSurfaceId(slide.id);
  const st = useEditor.getState();
  const slideNo = (id: string) => deck.slides.findIndex((s) => s.id === id) + 1;
  const list = deck.comments
    .filter((c) => (scope === 'all' || c.slideId === slide.id) && (showResolved || !c.resolved))
    .sort((a, b) => slideNo(a.slideId) - slideNo(b.slideId) || a.createdAt - b.createdAt);
  const selected = slide.elements.find((e) => e.id === selectedId);
  const saveName = (n: string) => {
    setName(n);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* ignore */
    }
  };
  const add = () => {
    const text = draft.trim();
    if (!text || onSurface) return;
    st.update((d) => {
      d.comments.push({ id: uid(), slideId: slide.id, elementId: selected?.id, author: name.trim() || 'You', text, createdAt: Date.now(), resolved: false, replies: [] });
    });
    setDraft('');
  };
  const change = (id: string, fn: (c: Comment) => void) =>
    st.update((d) => {
      const c = d.comments.find((x) => x.id === id);
      if (c) fn(c);
    });

  return (
    <aside className="comments" aria-label="Comments">
      <div className="comments-head">
        <h2>Comments</h2>
        <button className="icon-btn" title="Close comments" onClick={toggleComments}><Icon name="x" /></button>
      </div>
      <div className="seg two comments-scope">
        <button className={scope === 'slide' ? 'active' : ''} onClick={() => setScope('slide')}>This slide</button>
        <button className={scope === 'all' ? 'active' : ''} onClick={() => setScope('all')}>All slides</button>
      </div>
      <label className="check small">
        <input type="checkbox" checked={showResolved} onChange={(e) => useComments.setState({ showResolved: e.target.checked })} /> Show resolved
      </label>
      <div className="comments-list">
        {list.length === 0 && <p className="muted small">No comments {scope === 'slide' ? 'on this slide' : 'yet'}.</p>}
        {list.map((c) => {
          const target = deck.slides.find((s) => s.id === c.slideId)?.elements.find((e) => e.id === c.elementId);
          return (
            <article key={c.id} className={`comment ${c.resolved ? 'resolved' : ''}`}>
              <header>
                <span className="avatar" aria-hidden="true">{initials(c.author)}</span>
                <span className="grow">
                  <strong>{c.author}</strong>
                  <span className="muted small"> · {ago(c.createdAt)}{scope === 'all' ? ` · slide ${slideNo(c.slideId)}` : ''}</span>
                </span>
                <button className="icon-btn tiny" title={c.resolved ? 'Reopen' : 'Resolve'} aria-label={c.resolved ? 'Reopen' : 'Resolve'} onClick={() => change(c.id, (x) => void (x.resolved = !x.resolved))}>{c.resolved ? '↺' : '✓'}</button>
                <button
                  className="icon-btn tiny danger"
                  title="Delete comment"
                  onClick={() => st.update((d) => void (d.comments = d.comments.filter((x) => x.id !== c.id)))}
                >
                  <Icon name="trash" size={14} />
                </button>
              </header>
              {target && (
                <button
                  className="comment-target"
                  onClick={() => {
                    st.setCurrentSlide(c.slideId);
                    st.select([target.id]);
                  }}
                >
                  📌 {target.name}
                </button>
              )}
              <p>{c.text}</p>
              {c.replies.map((r) => (
                <div key={r.id} className="reply">
                  <strong>{r.author}</strong> <span className="muted small">· {ago(r.createdAt)}</span>
                  <p>{r.text}</p>
                </div>
              ))}
              {!c.resolved && <ReplyBox onReply={(text) => change(c.id, (x) => void x.replies.push({ id: uid(), author: name.trim() || 'You', text, createdAt: Date.now() }))} />}
            </article>
          );
        })}
      </div>
      {onSurface ? (
        <p className="muted small">Comments are added on slides, not on the Slide Master.</p>
      ) : (
        <div className="comment-new">
          <textarea
            rows={3}
            placeholder={selected ? `Comment on “${selected.name}”…` : 'Add a comment to this slide…'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && add()}
            aria-label="New comment"
          />
          <div className="row gap">
            <input className="comment-name" value={name} onChange={(e) => saveName(e.target.value)} aria-label="Your name" title="Your name" />
            <span className="grow" />
            <button className="btn small primary" disabled={!draft.trim()} onClick={add}>Comment</button>
          </div>
          <p className="muted small">Comments are saved with the presentation (and in project files you share). Ctrl+Enter to send.</p>
        </div>
      )}
    </aside>
  );
}

function ReplyBox({ onReply }: { onReply: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="reply-box"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onReply(text.trim());
        setText('');
      }}
    >
      <input value={text} placeholder="Reply…" aria-label="Reply" onChange={(e) => setText(e.target.value)} />
      <button className="btn small" disabled={!text.trim()}>Reply</button>
    </form>
  );
}
