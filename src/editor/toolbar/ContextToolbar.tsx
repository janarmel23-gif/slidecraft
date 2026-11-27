import type { ReactNode } from 'react';
import { getCurrentSlide, useEditor } from '../../store/editorStore';
import type { LineElement, ShapeElement, SlideElement, TextStyle } from '../../model/types';
import { useActiveTextEditor } from '../canvas/TextEditor';
import { Icon, type IconName } from '../../ui/Icon';

export const FONTS = [
  'Inter',
  'Montserrat',
  'Poppins',
  'Playfair Display',
  'Roboto Slab',
  'Lora',
  'Arial',
  'Georgia',
  'Times New Roman',
  'Courier New',
];
const SIZES = [12, 14, 18, 24, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120, 144];

/** Canva-style toolbar above the canvas whose controls follow the current selection. */
export function ContextToolbar() {
  const slide = useEditor(getCurrentSlide);
  const selectedIds = useEditor((s) => s.selectedIds);
  const editingId = useEditor((s) => s.editingId);
  const selected = slide?.elements.filter((e) => selectedIds.includes(e.id)) ?? [];

  if (!slide) return <div className="ctx-toolbar" />;
  if (selected.length === 0) return <SlideToolbar />;

  const textTargets = selected.filter((e) => e.type === 'text' || (e.type === 'shape' && e.style));
  const shapes = selected.filter((e): e is ShapeElement => e.type === 'shape');
  const lines = selected.filter((e): e is LineElement => e.type === 'line');
  const allText = textTargets.length === selected.length;

  return (
    <div className="ctx-toolbar" role="toolbar" aria-label="Format selection">
      {shapes.length > 0 && <ShapeControls shapes={shapes} />}
      {lines.length > 0 && <LineControls lines={lines} />}
      {(allText || (editingId && textTargets.length > 0)) && <TextControls targets={textTargets} />}
      <div className="tb-spacer" />
      <CommonControls selected={selected} />
    </div>
  );
}

function Btn({ icon, title, active, onClick, disabled }: { icon: IconName; title: string; active?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      className={`tb-btn ${active ? 'active' : ''}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      // Keep focus in the text editor so formatting applies to the selected words.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

function ColorInput({ value, title, onChange, children }: { value: string; title: string; onChange: (v: string) => void; children?: ReactNode }) {
  const safe = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000';
  return (
    <label className="tb-color" title={title}>
      {children}
      <span className="tb-color-chip" style={{ background: value === 'transparent' ? 'repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0/8px 8px' : value }} />
      <input type="color" value={safe} aria-label={title} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

const Sep = () => <div className="tb-sep" />;

function TextControls({ targets }: { targets: SlideElement[] }) {
  const editor = useActiveTextEditor((s) => s.editor);
  useActiveTextEditor((s) => s.tick); // re-render when the text selection changes
  const editingId = useEditor((s) => s.editingId);
  const first = targets[0] as { style?: TextStyle } | undefined;
  const style = first?.style;
  if (!style) return null;
  const ids = targets.map((t) => t.id);
  const isEditing = !!editor && !!editingId && ids.includes(editingId);

  const setStyle = (patch: Partial<TextStyle>, key?: string) =>
    useEditor.getState().updateElements(
      ids,
      (el) => {
        if ('style' in el && el.style) Object.assign(el.style, patch);
      },
      key,
    );

  /** While typing, B/I/U/S format the selected words; otherwise they apply to the whole box. */
  const mark = (name: 'bold' | 'italic' | 'underline' | 'strike') => {
    if (isEditing && editor) {
      const chain = editor.chain().focus();
      ({ bold: () => chain.toggleBold(), italic: () => chain.toggleItalic(), underline: () => chain.toggleUnderline(), strike: () => chain.toggleStrike() })[name]().run();
    } else setStyle({ [name]: !style[name] });
  };

  const aligns: { v: TextStyle['align']; icon: IconName }[] = [
    { v: 'left', icon: 'alignLeft' },
    { v: 'center', icon: 'alignCenter' },
    { v: 'right', icon: 'alignRight' },
    { v: 'justify', icon: 'alignJustify' },
  ];
  const nextAlign = aligns[(aligns.findIndex((a) => a.v === style.align) + 1) % aligns.length];
  const valigns: { v: TextStyle['verticalAlign']; icon: IconName }[] = [
    { v: 'top', icon: 'vTop' },
    { v: 'middle', icon: 'vMiddle' },
    { v: 'bottom', icon: 'vBottom' },
  ];
  const nextV = valigns[(valigns.findIndex((a) => a.v === style.verticalAlign) + 1) % valigns.length];

  return (
    <>
      <select className="tb-select font" value={style.fontFamily} title="Font" onChange={(e) => setStyle({ fontFamily: e.target.value })} style={{ fontFamily: style.fontFamily }}>
        {!FONTS.includes(style.fontFamily) && <option>{style.fontFamily}</option>}
        {FONTS.map((f) => (
          <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>
        ))}
      </select>
      <div className="tb-size">
        <button className="tb-btn" title="Decrease font size" onMouseDown={(e) => e.preventDefault()} onClick={() => setStyle({ fontSize: Math.max(6, style.fontSize - 2) }, 'font-size')}>
          <Icon name="minus" size={14} />
        </button>
        <input
          type="number"
          list="font-sizes"
          min={6}
          max={400}
          value={style.fontSize}
          title="Font size"
          aria-label="Font size"
          onChange={(e) => {
            const v = Number(e.target.value);
            if (v >= 6 && v <= 400) setStyle({ fontSize: v }, 'font-size');
          }}
        />
        <datalist id="font-sizes">{SIZES.map((s) => <option key={s} value={s} />)}</datalist>
        <button className="tb-btn" title="Increase font size" onMouseDown={(e) => e.preventDefault()} onClick={() => setStyle({ fontSize: Math.min(400, style.fontSize + 2) }, 'font-size')}>
          <Icon name="plus" size={14} />
        </button>
      </div>
      <ColorInput value={style.color} title="Text color" onChange={(v) => setStyle({ color: v }, 'text-color')}>
        <span className="tb-color-letter">A</span>
      </ColorInput>
      <Sep />
      <Btn icon="bold" title="Bold (Ctrl+B)" active={isEditing ? editor?.isActive('bold') : style.bold} onClick={() => mark('bold')} />
      <Btn icon="italic" title="Italic (Ctrl+I)" active={isEditing ? editor?.isActive('italic') : style.italic} onClick={() => mark('italic')} />
      <Btn icon="underline" title="Underline (Ctrl+U)" active={isEditing ? editor?.isActive('underline') : style.underline} onClick={() => mark('underline')} />
      <Btn icon="strike" title="Strikethrough" active={isEditing ? editor?.isActive('strike') : style.strike} onClick={() => mark('strike')} />
      <Sep />
      <Btn icon={aligns.find((a) => a.v === style.align)?.icon ?? 'alignLeft'} title={`Align: ${style.align} (click for ${nextAlign.v})`} onClick={() => setStyle({ align: nextAlign.v })} />
      <Btn icon={valigns.find((a) => a.v === style.verticalAlign)?.icon ?? 'vTop'} title={`Vertical: ${style.verticalAlign} (click for ${nextV.v})`} onClick={() => setStyle({ verticalAlign: nextV.v })} />
      {isEditing && editor && (
        <>
          <Btn icon="rows" title="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()} />
        </>
      )}
    </>
  );
}

function ShapeControls({ shapes }: { shapes: ShapeElement[] }) {
  const ids = shapes.map((s) => s.id);
  const s = shapes[0];
  const upd = (patch: Partial<ShapeElement>, key?: string) =>
    useEditor.getState().updateElements(ids, patch as Partial<SlideElement>, key);
  return (
    <>
      <ColorInput value={s.fill} title="Fill color" onChange={(v) => upd({ fill: v }, 'fill')} />
      <ColorInput value={s.strokeWidth > 0 ? s.stroke : 'transparent'} title="Border color" onChange={(v) => upd({ stroke: v, strokeWidth: s.strokeWidth || 4 }, 'stroke')}>
        <span className="tb-color-letter border">▢</span>
      </ColorInput>
      <select className="tb-select" title="Border width" value={s.strokeWidth} onChange={(e) => upd({ strokeWidth: Number(e.target.value), stroke: s.stroke === 'transparent' ? '#111827' : s.stroke })}>
        {[0, 1, 2, 4, 6, 8, 12, 16].map((w) => (
          <option key={w} value={w}>{w === 0 ? 'No border' : `${w}px`}</option>
        ))}
      </select>
      <Sep />
    </>
  );
}

function LineControls({ lines }: { lines: LineElement[] }) {
  const ids = lines.map((l) => l.id);
  const l = lines[0];
  const upd = (patch: Partial<LineElement>, key?: string) =>
    useEditor.getState().updateElements(ids, patch as Partial<SlideElement>, key);
  return (
    <>
      <ColorInput value={l.stroke} title="Line color" onChange={(v) => upd({ stroke: v }, 'line-color')} />
      <select className="tb-select" title="Line weight" value={l.strokeWidth} onChange={(e) => upd({ strokeWidth: Number(e.target.value) })}>
        {[1, 2, 4, 6, 8, 12, 16, 24].map((w) => <option key={w} value={w}>{w}px</option>)}
      </select>
      <select className="tb-select" title="Line style" value={l.dash ?? 'solid'} onChange={(e) => upd({ dash: e.target.value as LineElement['dash'] })}>
        <option value="solid">Solid</option>
        <option value="dash">Dashed</option>
        <option value="dot">Dotted</option>
      </select>
      <button className={`tb-btn text ${l.startArrow ? 'active' : ''}`} title="Start arrow" onClick={() => upd({ startArrow: !l.startArrow })}>←</button>
      <button className={`tb-btn text ${l.endArrow ? 'active' : ''}`} title="End arrow" onClick={() => upd({ endArrow: !l.endArrow })}>→</button>
      <Sep />
    </>
  );
}

function CommonControls({ selected }: { selected: SlideElement[] }) {
  const st = useEditor.getState();
  const ids = selected.map((e) => e.id);
  const locked = selected.every((e) => e.locked);
  const opacity = Math.round((selected[0]?.opacity ?? 1) * 100);
  return (
    <>
      <AnimateButton />
      <Sep />
      <label className="tb-opacity" title="Transparency">
        <span>Opacity</span>
        <input type="range" min={0} max={100} value={opacity} onChange={(e) => st.updateElements(ids, { opacity: Number(e.target.value) / 100 }, 'opacity')} />
        <span className="tb-num">{opacity}%</span>
      </label>
      <Sep />
      <Btn icon="front" title="Bring forward (Ctrl+])" onClick={() => st.reorder('forward')} />
      <Btn icon="back" title="Send backward (Ctrl+[)" onClick={() => st.reorder('backward')} />
      <Btn icon={locked ? 'lock' : 'unlock'} title={locked ? 'Unlock' : 'Lock'} active={locked} onClick={() => st.updateElements(ids, { locked: !locked })} />
      <Btn icon="copy" title="Duplicate (Ctrl+D)" onClick={st.duplicateSelected} />
      <Btn icon="trash" title="Delete (Del)" onClick={st.deleteSelected} />
    </>
  );
}

function AnimateButton({ label = 'Animate' }: { label?: string }) {
  const open = useEditor((s) => s.panel === 'animate');
  return (
    <button
      className={`tb-text-btn ${open ? 'active' : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => useEditor.getState().setPanel(open ? null : 'animate')}
    >
      <Icon name="sparkle" size={16} /> {label}
    </button>
  );
}

function SlideToolbar() {
  const deck = useEditor((s) => s.deck)!;
  const slide = useEditor(getCurrentSlide)!;
  const st = useEditor.getState();
  const bg = slide.background?.kind === 'solid' ? slide.background.color : deck.masters[0]?.background.kind === 'solid' ? deck.masters[0].background.color : '#ffffff';
  return (
    <div className="ctx-toolbar" role="toolbar" aria-label="Slide">
      <ColorInput
        value={bg}
        title="Slide background"
        onChange={(v) =>
          st.update(
            (d) => {
              const s = d.slides.find((x) => x.id === slide.id);
              if (s) s.background = { kind: 'solid', color: v };
            },
            { key: 'bg-color' },
          )
        }
      >
        <span className="tb-label">Background</span>
      </ColorInput>
      <Sep />
      <label className="tb-label-select">
        <span className="tb-label">Layout</span>
        <select className="tb-select" value={slide.layoutId} onChange={(e) => st.setSlideLayout(slide.id, e.target.value)}>
          {deck.layouts.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      <Sep />
      <Btn icon={slide.hidden ? 'eyeOff' : 'eye'} title={slide.hidden ? 'Unhide slide' : 'Hide slide in slide show'} active={slide.hidden} onClick={() => st.toggleSlideHidden(slide.id)} />
      <Sep />
      <AnimateButton label="Animate & transitions" />
      <div className="tb-spacer" />
      <span className="muted small">Select an element to format it · double-click text to edit</span>
    </div>
  );
}
