import { useEditor } from '../../store/editorStore';
import { htmlText } from '../tools/logic';
import { textToHtml } from '../../ai/local/tasks';
import type { SlideElement } from '../../model/types';

type TextLike = Extract<SlideElement, { html?: string }> & { html: string };
const hasText = (el: SlideElement): el is TextLike => 'html' in el && typeof el.html === 'string';
/** Plain text with one line per paragraph / list item, for editing. */
const toLines = (html: string) =>
  htmlText(html.replace(/<\/(p|li|h[1-6])>/gi, '$&\n'))
    .split(/\s*\n\s*/)
    .join('\n')
    .trim();
const linesOf = (html: string) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  const blocks = div.querySelectorAll('p, li, h1, h2, h3');
  return blocks.length ? Array.from(blocks).map((b) => b.textContent ?? '').filter((t) => t.trim()).join('\n') : toLines(html);
};

/** PowerPoint-style Outline view: all slide text in one place. */
export function OutlineView() {
  const deck = useEditor((s) => s.deck)!;
  const edit = (slideId: string, elId: string, text: string, list: boolean) =>
    useEditor.getState().update(
      (d) => {
        const el = d.slides.find((s) => s.id === slideId)?.elements.find((e) => e.id === elId);
        if (el && 'html' in el) el.html = textToHtml(text, list);
      },
      { key: `outline-${elId}` },
    );
  const open = (slideId: string) => {
    const st = useEditor.getState();
    st.setCurrentSlide(slideId);
    st.setView('normal');
  };
  return (
    <div className="outline-view">
      <p className="muted small">Edit the words of every slide here. Formatting of a box resets to plain text once you change it. Ctrl+Z undoes.</p>
      {deck.slides.map((slide, i) => {
        const texts = slide.elements.filter(hasText).sort((a, b) => a.y - b.y || a.x - b.x);
        const title = texts.find((t) => t.placeholder === 'title') ?? texts[0];
        const rest = texts.filter((t) => t !== title);
        return (
          <section key={slide.id} className={`outline-slide ${slide.hidden ? 'is-hidden' : ''}`}>
            <button className="outline-num" title="Open this slide" onClick={() => open(slide.id)}>{i + 1}</button>
            <div className="outline-body">
              {title ? (
                <input
                  className="outline-title"
                  aria-label={`Slide ${i + 1} title`}
                  defaultValue={linesOf(title.html).replace(/\n/g, ' ')}
                  key={`${title.id}-${title.html.length}`}
                  onChange={(e) => edit(slide.id, title.id, e.target.value, false)}
                />
              ) : (
                <span className="muted small">(no text on this slide)</span>
              )}
              {rest.map((t) => {
                const list = t.html.includes('<li');
                const value = linesOf(t.html);
                return (
                  <textarea
                    key={t.id}
                    className={`outline-text ${list ? 'is-list' : ''}`}
                    aria-label={`${t.name} on slide ${i + 1}`}
                    rows={Math.min(8, Math.max(1, value.split('\n').length))}
                    defaultValue={value}
                    onChange={(e) => edit(slide.id, t.id, e.target.value, list)}
                  />
                );
              })}
              {slide.notes.trim() && <p className="outline-notes">📝 {slide.notes}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
