import { memo, useContext, type CSSProperties, type ReactNode } from 'react';
import type {
  ImageElement,
  LineElement,
  MediaElement,
  ShapeElement,
  SlideElement,
  TextElement,
  TextStyle,
} from '../model/types';
import { SHAPE_PATHS } from '../model/shapes';
import { frameMaskUrl } from '../model/frame';
import { PLACEHOLDER_PROMPTS } from '../model/layouts';
import { useAssetUrl } from '../storage/assets';
import { effectsCss, filterCss, isEmptyHtml, textCss } from './styles';
import { ChartContent, DrawingContent, IconContent, TableContent, usePageTokens } from './objects';
import { InteractiveContext, WidgetContent } from './widgets';

export interface ElementViewProps {
  el: SlideElement;
  /** Show "Click to add title" prompts and dashed outlines for empty placeholders (editor only). */
  showPrompts?: boolean;
  /** Replaces the text content while the user edits it (editor only). */
  editingSlot?: ReactNode;
  onDoubleClick?: (e: React.MouseEvent) => void;
  /** Table being edited in place (editor only). */
  tableEditing?: boolean;
  onTableCell?: (elementId: string, r: number, c: number, html: string) => void;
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
  tableEditing,
  onTableCell,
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
      data-link-url={el.link?.kind === 'url' ? el.link.href : undefined}
      data-link-slide={el.link?.kind === 'slide' ? el.link.slideId : undefined}
      data-link-nav={el.link?.kind === 'nav' ? el.link.to : undefined}
      role={el.alt ? 'img' : undefined}
      aria-label={el.alt || undefined}
      style={outer}
      onDoubleClick={onDoubleClick}
    >
      {/* Animation layer: animations play here so the outer node keeps its position. */}
      <div className="sc-anim">
        <div className="sc-el-inner" style={effectsCss(el.effects)}>
          <Content el={el} showPrompts={showPrompts} editingSlot={editingSlot} tableEditing={tableEditing} onTableCell={onTableCell} />
        </div>
      </div>
    </div>
  );
});

function Content({ el, showPrompts, editingSlot, tableEditing, onTableCell }: Omit<ElementViewProps, 'onDoubleClick'>) {
  switch (el.type) {
    case 'text':
      return <TextContent el={el} showPrompts={showPrompts} editingSlot={editingSlot} />;
    case 'shape':
      return <ShapeContent el={el} editingSlot={editingSlot} />;
    case 'line':
      return <LineContent el={el} />;
    case 'image':
      return <ImageContent el={el} />;
    case 'table':
      return <TableContent el={el} editing={tableEditing} onCellChange={(r, c, html) => onTableCell?.(el.id, r, c, html)} />;
    case 'chart':
      return <ChartContent el={el} />;
    case 'icon':
      return <IconContent el={el} />;
    case 'drawing':
      return <DrawingContent el={el} />;
    case 'widget':
      return <WidgetContent el={el} />;
    case 'video':
    case 'audio':
      return <MediaContent el={el} />;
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
  const tokens = usePageTokens();
  return (
    <div className="sc-textbox" style={textCss(style)}>
      {editingSlot ??
        (prompt ? (
          <div className="sc-text sc-prompt">
            <p>{prompt}</p>
          </div>
        ) : (
          <div className="sc-text" dangerouslySetInnerHTML={{ __html: tokens(html) }} />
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
          fillOpacity={el.fillOpacity != null && el.fillOpacity < 1 ? el.fillOpacity : undefined}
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
  const filter = filterCss(el.filters);
  // A frame clips the picture to a shape or freehand strokes with a CSS mask.
  const mask: CSSProperties | undefined = el.frame
    ? (() => {
        const m = frameMaskUrl(el.frame);
        return { maskImage: m, WebkitMaskImage: m, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat' };
      })()
    : undefined;
  return (
    <div className={`sc-image ${el.frame ? 'sc-framed' : ''}`} style={{ borderRadius: el.frame ? 0 : el.radius ?? 0, ...mask }}>
      {url ? (
        <img
          src={url}
          alt={el.alt ?? el.name}
          draggable={false}
          style={{
            filter: filter || undefined,
            transform: `scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})`,
            // A crop (e.g. from an imported PowerPoint) shows only that part of the picture.
            ...(el.crop
              ? {
                  position: 'absolute',
                  objectFit: 'fill',
                  width: `${100 / el.crop.w}%`,
                  height: `${100 / el.crop.h}%`,
                  left: `${(-el.crop.x / el.crop.w) * 100}%`,
                  top: `${(-el.crop.y / el.crop.h) * 100}%`,
                  maxWidth: 'none',
                }
              : {}),
          }}
        />
      ) : el.frame ? (
        <div className="sc-frame-empty" aria-label="Empty frame: drop a photo here" />
      ) : (
        <div className="sc-image-missing">Image</div>
      )}
    </div>
  );
}

/** Video and audio. They only play in the slide show (and shared pages); in the editor they are a still. */
function MediaContent({ el }: { el: MediaElement }) {
  const url = useAssetUrl(el.src);
  const live = useContext(InteractiveContext);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (el.type === 'audio') {
    return (
      <div className="sc-audio">
        <span className="sc-audio-icon" aria-hidden="true">🔊</span>
        {live && url ? (
          <audio src={url} controls autoPlay={el.autoplay} loop={el.loop} onClick={stop} onPointerDown={stop} />
        ) : (
          <span className="sc-audio-name">{el.name}</span>
        )}
      </div>
    );
  }
  return (
    <div className="sc-video">
      {url ? (
        <video
          src={url}
          poster={el.poster}
          controls={live}
          autoPlay={live && el.autoplay}
          loop={el.loop}
          muted={live && el.autoplay ? undefined : !live}
          preload="metadata"
          playsInline
          onClick={live ? stop : undefined}
          onPointerDown={live ? stop : undefined}
        />
      ) : (
        <div className="sc-image-missing">Video</div>
      )}
      {!live && <span className="sc-video-badge" aria-hidden="true">▶</span>}
    </div>
  );
}
