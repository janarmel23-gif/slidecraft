import { Extension, Mark, mergeAttributes, type Editor } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';

/**
 * Extra text formatting for PowerPoint's Home → Font group: superscript, subscript and text
 * highlight colour. They save as <sup>, <sub> and <mark style="background-color: …">.
 */
export const Superscript = Mark.create({
  name: 'superscript',
  excludes: 'subscript',
  addKeyboardShortcuts() {
    return { 'Mod-.': () => this.editor.commands.toggleMark(this.name) };
  },
  parseHTML: () => [{ tag: 'sup' }],
  renderHTML: ({ HTMLAttributes }) => ['sup', mergeAttributes(HTMLAttributes), 0],
});

export const Subscript = Mark.create({
  name: 'subscript',
  excludes: 'superscript',
  addKeyboardShortcuts() {
    return { 'Mod-,': () => this.editor.commands.toggleMark(this.name) };
  },
  parseHTML: () => [{ tag: 'sub' }],
  renderHTML: ({ HTMLAttributes }) => ['sub', mergeAttributes(HTMLAttributes), 0],
});

export const Highlight = Mark.create({
  name: 'highlight',
  addAttributes: () => ({
    color: {
      default: '#fef08a',
      parseHTML: (el) => (el as HTMLElement).style.backgroundColor || el.getAttribute('data-color') || '#fef08a',
      renderHTML: (attrs) => ({ style: `background-color: ${attrs.color as string}` }),
    },
  }),
  parseHTML: () => [{ tag: 'mark' }],
  renderHTML: ({ HTMLAttributes }) => ['mark', mergeAttributes(HTMLAttributes), 0],
});

/**
 * Keeps the "this paragraph is a translation" marker (data-tr="id") on bilingual slides while
 * the text is edited.
 */
export const TranslationLine = Extension.create({
  name: 'translationLine',
  addGlobalAttributes: () => [
    {
      types: ['paragraph'],
      attributes: {
        tr: {
          default: null,
          parseHTML: (el) => el.getAttribute('data-tr'),
          renderHTML: (attrs) => (attrs.tr ? { 'data-tr': attrs.tr as string } : {}),
        },
      },
    },
  ],
});

// ------------------------------------------------------------------ Change case

export type CaseMode = 'sentence' | 'lower' | 'upper' | 'title' | 'toggle';
export const CASE_LABELS: Record<CaseMode, string> = {
  sentence: 'Sentence case.',
  lower: 'lowercase',
  upper: 'UPPERCASE',
  title: 'Capitalize Each Word',
  toggle: 'tOGGLE cASE',
};

/**
 * Change the case of a run of text. `state.start` carries over between pieces so a sentence or
 * word split across bold/italic runs is still handled as one.
 */
export function changeCase(text: string, mode: CaseMode, state = { start: true, word: true }): string {
  let out = '';
  for (const ch of text) {
    const isLetter = ch.toLowerCase() !== ch.toUpperCase();
    let next = ch;
    if (mode === 'lower') next = ch.toLowerCase();
    else if (mode === 'upper') next = ch.toUpperCase();
    else if (mode === 'toggle') next = ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase();
    else if (mode === 'title') next = isLetter && state.word ? ch.toUpperCase() : ch.toLowerCase();
    else if (mode === 'sentence') next = isLetter && state.start ? ch.toUpperCase() : ch.toLowerCase();
    if (isLetter) {
      state.start = false;
      state.word = false;
    } else if (/[.!?]/.test(ch)) state.start = true;
    else if (/\s|[-/(]/.test(ch)) state.word = true;
    out += next;
  }
  return out;
}

/** Change the case of the words selected in the editor, keeping their formatting. */
export function changeCaseInEditor(editor: Editor, mode: CaseMode) {
  const { state } = editor;
  let { from, to } = state.selection;
  if (from === to) {
    // Nothing selected: the whole box, like PowerPoint does for the word under the caret's box.
    from = 0;
    to = state.doc.content.size;
  }
  const pieces: { pos: number; node: PMNode; start: number; end: number }[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return;
    pieces.push({ pos, node, start: Math.max(from, pos), end: Math.min(to, pos + node.nodeSize) });
  });
  const caseState = { start: true, word: true };
  const changes = pieces.map((p) => {
    const text = p.node.text!.slice(p.start - p.pos, p.end - p.pos);
    return { ...p, text: changeCase(text, mode, caseState) };
  });
  const tr = state.tr;
  for (const c of changes.reverse()) {
    if (!c.text) continue;
    tr.replaceWith(c.start, c.end, state.schema.text(c.text, c.node.marks));
  }
  editor.view.dispatch(tr);
  editor.commands.focus();
}

/** Change the case of all the text in some saved HTML (for a box that is selected, not being edited). */
export function changeCaseInHtml(html: string, mode: CaseMode): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild!;
  const state = { start: true, word: true };
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) n.textContent = changeCase(n.textContent ?? '', mode, state);
    else {
      if (n instanceof Element && /^(P|LI)$/.test(n.tagName) && mode === 'sentence') state.start = true;
      n.childNodes.forEach(walk);
    }
  };
  walk(root);
  return root.innerHTML;
}

/** Remove character formatting (bold, italic, colours, highlight…) from saved HTML; keeps paragraphs, lists and links. */
export function clearFormattingInHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild!;
  root.querySelectorAll('strong,b,em,i,u,s,strike,del,sup,sub,mark,span').forEach((el) => el.replaceWith(...Array.from(el.childNodes)));
  root.querySelectorAll('[style]').forEach((el) => el.removeAttribute('style'));
  return root.innerHTML;
}
