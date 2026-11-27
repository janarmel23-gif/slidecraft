import { beforeEach, describe, expect, it } from 'vitest';
import { useEditor, getCurrentSlide } from './editorStore';
import { createPresentation, createShape, createText } from '../model/factories';
import { TITLE_LAYOUT_ID } from '../model/layouts';

const st = () => useEditor.getState();

beforeEach(() => {
  st().load(createPresentation({ title: 'Test' }));
});

describe('editor store', () => {
  it('creates a deck with one title slide holding title and subtitle placeholders', () => {
    const slide = getCurrentSlide(st())!;
    expect(st().deck!.slides).toHaveLength(1);
    expect(slide.layoutId).toBe(TITLE_LAYOUT_ID);
    expect(slide.elements.map((e) => e.placeholder)).toEqual(['title', 'subtitle']);
  });

  it('adds, moves and undoes element edits', () => {
    const shape = createShape(st().deck!.theme, 'rect');
    st().addElement(shape);
    expect(st().selectedIds).toEqual([shape.id]);

    st().nudge(10, 0);
    st().nudge(10, 0); // merges with the previous nudge into one undo step
    expect(getCurrentSlide(st())!.elements.find((e) => e.id === shape.id)!.x).toBe(shape.x + 20);

    st().undo();
    expect(getCurrentSlide(st())!.elements.find((e) => e.id === shape.id)!.x).toBe(shape.x);
    st().undo();
    expect(getCurrentSlide(st())!.elements.find((e) => e.id === shape.id)).toBeUndefined();
    expect(st().selectedIds).toEqual([]); // selection is reconciled after undo

    st().redo();
    expect(getCurrentSlide(st())!.elements.find((e) => e.id === shape.id)).toBeDefined();
  });

  it('adds, duplicates, reorders and deletes slides but always keeps one', () => {
    const second = st().addSlide();
    expect(st().deck!.slides).toHaveLength(2);
    expect(st().currentSlideId).toBe(second);

    st().duplicateSlides([second]);
    const slides = st().deck!.slides;
    expect(slides).toHaveLength(3);
    // Duplicates get fresh element ids
    const ids1 = slides[1].elements.map((e) => e.id);
    const ids2 = slides[2].elements.map((e) => e.id);
    expect(ids1.some((id) => ids2.includes(id))).toBe(false);

    const firstId = slides[0].id;
    st().moveSlide(0, 2);
    expect(st().deck!.slides[2].id).toBe(firstId);

    st().deleteSlides(st().deck!.slides.map((s) => s.id));
    expect(st().deck!.slides).toHaveLength(3); // refusing to delete every slide
    st().deleteSlides([firstId]);
    expect(st().deck!.slides).toHaveLength(2);
  });

  it('copies and pastes with offset and new ids', () => {
    const text = createText(st().deck!.theme);
    st().addElement(text);
    st().copy();
    st().paste();
    const els = getCurrentSlide(st())!.elements;
    const pasted = els[els.length - 1];
    expect(pasted.id).not.toBe(text.id);
    expect(pasted.x).toBe(text.x + 30);
    expect(st().selectedIds).toEqual([pasted.id]);
  });

  it('reorders layers', () => {
    const a = createShape(st().deck!.theme, 'rect');
    const b = createShape(st().deck!.theme, 'ellipse');
    st().addElement(a);
    st().addElement(b);
    st().select([b.id]);
    st().reorder('back');
    expect(getCurrentSlide(st())!.elements[0].id).toBe(b.id);
    st().reorder('front');
    const els = getCurrentSlide(st())!.elements;
    expect(els[els.length - 1].id).toBe(b.id);
  });

  it('keeps placeholder text when changing layout', () => {
    const slide = getCurrentSlide(st())!;
    const title = slide.elements.find((e) => e.placeholder === 'title')!;
    st().updateElements([title.id], { html: '<p>Hello</p>' } as never);
    st().setSlideLayout(slide.id, 'layout-title-content');
    const after = getCurrentSlide(st())!;
    expect(after.layoutId).toBe('layout-title-content');
    const newTitle = after.elements.find((e) => e.placeholder === 'title');
    expect(newTitle && 'html' in newTitle && newTitle.html).toBe('<p>Hello</p>');
    expect(after.elements.some((e) => e.placeholder === 'body')).toBe(true);
  });

  it('creates sections and moves following slides into them', () => {
    st().addSlide();
    const third = st().addSlide();
    st().addSection(third, 'Results');
    const d = st().deck!;
    expect(d.sections.map((s) => s.name)).toEqual(['Default Section', 'Results']);
    expect(d.slides[2].sectionId).toBe(d.sections[1].id);
    expect(d.slides[0].sectionId).toBe(d.sections[0].id);
    st().removeSection(d.sections[1].id);
    expect(st().deck!.slides[2].sectionId).toBe(d.sections[0].id);
  });
});
