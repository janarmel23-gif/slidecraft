import { useEffect } from 'react';
import { create } from 'zustand';
import { EditorContent, useEditor as useTiptap, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Placeholder } from '@tiptap/extensions';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import { PLACEHOLDER_PROMPTS } from '../../model/layouts';
import { isEmptyHtml } from '../../render/styles';
import { Highlight, Subscript, Superscript, TranslationLine } from './textMarks';
import { useViewOptions } from '../viewOptions';
import type { ShapeElement, SlideElement, TextElement } from '../../model/types';

/** The TipTap editor that is currently editing text, so the toolbar can format the selection. */
export const useActiveTextEditor = create<{ editor: Editor | null; tick: number }>(() => ({
  editor: null,
  tick: 0,
}));
/** Bumped on every editor transaction so toolbar "active" states (bold, italic…) stay current. */
const bump = () => useActiveTextEditor.setState((s) => ({ tick: s.tick + 1 }));

export function TextEditor({ el }: { el: TextElement | ShapeElement }) {
  const prompt =
    el.type === 'text' && el.placeholder ? PLACEHOLDER_PROMPTS[el.placeholder] : 'Type something';

  const editor = useTiptap({
    extensions: [
      StarterKit.configure({
        heading: false,
        codeBlock: false,
        code: false,
        blockquote: false,
        horizontalRule: false,
        link: { openOnClick: false },
      }),
      Placeholder.configure({ placeholder: prompt }),
      Superscript,
      Subscript,
      Highlight,
      TranslationLine,
    ],
    // Spell check underlines misspelt words while typing (Review → Spelling turns it off).
    editorProps: { attributes: { spellcheck: String(useViewOptions.getState().spellcheck) } },
    // Content placeholders start as a bulleted list, like PowerPoint's body placeholders.
    content:
      el.type === 'text' && (el.placeholder === 'body' || el.placeholder === 'body2') && isEmptyHtml(el.html)
        ? '<ul><li><p></p></li></ul>'
        : (el.html ?? ''),
    autofocus: false, // focused explicitly below, after any stale double-click selection is cleared
    onTransaction: bump,
    onUpdate: ({ editor }) => {
      const raw = editor.getHTML();
      const html = isEmptyHtml(raw) ? '' : raw;
      const state = useEditor.getState();
      const current = getCurrentSlide(state)?.elements.find((e) => e.id === el.id);
      // Text boxes grow taller as you type, like Canva and PowerPoint's "resize shape to fit text".
      const needed = Math.ceil(editor.view.dom.scrollHeight);
      const grow = current?.type === 'text' && needed > current.h ? { h: needed } : {};
      state.updateElements([el.id], { html, ...grow } as Partial<SlideElement>, `text-${el.id}`);
    },
  });

  useEffect(() => {
    useActiveTextEditor.setState({ editor });
    if (!editor) return;
    // A double-click can leave a native selection pointing at the prompt text this editor
    // replaced; typed characters would then go nowhere. Reset it, then put the caret at the end.
    // Focus synchronously: TipTap's own focus waits for an animation frame, which never comes
    // while the page isn't painting, leaving keystrokes on whatever had focus before.
    window.getSelection()?.removeAllRanges();
    editor.commands.setTextSelection(editor.state.doc.content.size);
    editor.view.focus();
    return () => {
      useActiveTextEditor.setState({ editor: null });
    };
  }, [editor]);

  return <EditorContent editor={editor} className="sc-text sc-text-editing" />;
}
