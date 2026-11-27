import { memo, type CSSProperties, type ReactNode } from 'react';
import type {
  ImageElement,
  LineElement,
  ShapeElement,
  SlideElement,
  TextElement,
  TextStyle,
} from '../model/types';
import { SHAPE_PATHS } from '../model/shapes';
import { PLACEHOLDER_PROMPTS } from '../model/layouts';
import { useAssetUrl } from '../storage/assets';
import { effectsCss, isEmptyHtml, textCss } from './styles';

export interface ElementViewProps {
  el: SlideElement;
  /** Show "Click to add title" prompts and dashed outlines for empty placeholders (editor only). */
  showPrompts?: boolean;
  /** Replaces the text content while the user edits it (editor only). */
  editingSlot?: ReactNode;
  onDoubleClick?: (e: React.MouseEvent) => void;
}

/**
 * Renders one element at its slide position. Shared by the editor canvas, thumbnails,
 * the slide show and exporters. The outer div's transform must stay `rotate(...)` only,
 * because the editor's transform handles (Moveable) read and write it.
 */
export const ElementView = memo(function ElementView({
  el,
  showPrompts,
  editingSlot,
  onDoubleClick,
}: ElementViewProps) {
  if (el.hidden && !showPrompts) return null;
  const outer: CSSProperties = {
    position: 'absolute',
    left: el.x,
    top: el.y,
    width: el.w,
    height: el.h,
    transform: `rotate(${el.rotation}deg)`,
    opacity: el.hidden ? 0.35 : el.opacity,
  };
  const classes = ['sc-el', `sc-${el.type}`];
  if (el.locked) classes.push('is-locked');
  const emptyPlaceholder =
    showPrompts && el.placeholder && el.type === 'text' && isEmptyHtml(el.html) && !editingSlot;
  if (emptyPlaceholder) classes.push('is-empty-placeholder');

  return (
    <div
      className={classes.join(' ')}
      data-id={el.id}
      style={outer}
      onDoubleClick={onDoubleClick}
    >
      {/* Animation layer: animations play here so the outer node keeps its position. */}
      <div className="sc-anim">
        <div className="sc-el-inner" style={effectsCss(el.effects)}>
          <Content el={el} showPrompts={showPrompts} editingSlot={editingSlot} />
        </div>
      </div>
    </div>
  );
});

function Content({ el, showPrompts, editingSlot }: Omit<ElementViewProps, 'onDoubleClick'>) {
  switch (el.type) {
    case 'text':
      return <TextContent el={el} showPrompts={showPrompts} editingSlot={editingSlot} />;
    case 'shape':
      return <ShapeContent el={el} editingSlot={editingSlot} />;
    case 'line':
      return <LineContent el={el} />;
    case 'image':
      return <ImageContent el={el} />;
    default:
      return (
        <div className="sc-unsupported">
          {el.type.charAt(0).toUpperCase() + el.type.slice(1)}
        </div>
      );
  }
}

export function TextBlock({
  html,
  style,
  prompt,
  editingSlot,
}: {
  html: string;
  style: TextStyle;
  prompt?: string;
  editingSlot?: ReactNode;
}) {
  return (
    <div className="sc-textbox" style={textCss(style)}>
      {editingSlot ??
        (prompt ? (
          <div className="sc-text sc-prompt">
            <p>{prompt}</p>
          </div>
        ) : (
          <div className="sc-text" dangerouslySetInnerHTML={{ __html: html }} />
        ))}
    </div>
  );
}

function TextContent({
  el,
  showPrompts,
  editingSlot,
}: {
  el: TextElement;
  showPrompts?: boolean;
  editingSlot?: ReactNode;
}) {
  const prompt =
    showPrompts && el.placeholder && isEmptyHtml(el.html) ? PLACEHOLDER_PROMPTS[el.placeholder] : undefined;
  return <TextBlock html={el.html} style={el.style} prompt={prompt} editingSlot={editingSlot} />;
}

function ShapeContent({ el, editingSlot }: { el: ShapeElement; editingSlot?: ReactNode }) {
  return (
    <>
      <svg
        className="sc-shape-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
      >
        <path
          d={SHAPE_PATHS[el.shape]}
          fill={el.fill}
          stroke={el.strokeWidth > 0 ? el.stroke : 'none'}
          strokeWidth={el.strokeWidth}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {(el.html || editingSlot) && el.style && (
        <div className="sc-shape-text">
          <TextBlock html={el.html ?? ''} style={el.style} editingSlot={editingSlot} />
        </div>
      )}
    </>
  );
}

function LineContent({ el }: { el: LineElement }) {
  const dash = el.dash === 'dash' ? `${el.strokeWidth * 3} ${el.strokeWidth * 2}` : el.dash === 'dot' ? `0 ${el.strokeWidth * 2}` : undefined;
  const mid = el.h / 2;
  const id = `arrow-${el.id}`;
  return (
    <svg className="sc-line-svg" width="100%" height="100%" viewBox={`0 0 ${el.w} ${el.h}`} overflow="visible">
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10Z" fill={el.stroke} />
        </marker>
      </defs>
      <line
        x1={el.strokeWidth}
        y1={mid}
        x2={el.w - el.strokeWidth}
        y2={mid}
        stroke={el.stroke}
        strokeWidth={el.strokeWidth}
        strokeDasharray={dash}
        strokeLinecap="round"
        markerStart={el.startArrow ? `url(#${id})` : undefined}
        markerEnd={el.endArrow ? `url(#${id})` : undefined}
      />
    </svg>
  );
}

function ImageContent({ el }: { el: ImageElement }) {
  const url = useAssetUrl(el.src);
  const f = el.filters ?? {};
  const filter = [
    f.brightness != null && `brightness(${f.brightness})`,
    f.contrast != null && `contrast(${f.contrast})`,
    f.saturation != null && `saturate(${f.saturation})`,
    f.blur ? `blur(${f.blur}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="sc-image" style={{ borderRadius: el.radius ?? 0 }}>
      {url ? (
        <img
          src={url}
          alt={el.name}
          draggable={false}
          style={{
            filter: filter || undefined,
            transform: `scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})`,
          }}
        />
      ) : (
        <div className="sc-image-missing">Image</div>
      )}
    </div>
  );
}
