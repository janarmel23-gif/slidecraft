import type { CSSProperties } from 'react';
import type { Background, Effects, ImageElement, Presentation, Slide, TextStyle } from '../model/types';

export function backgroundCss(bg: Background | undefined, resolvedImage?: string): CSSProperties {
  if (!bg) return { background: '#ffffff' };
  switch (bg.kind) {
    case 'solid':
      return { background: bg.color };
    case 'gradient':
      return {
        background: `linear-gradient(${bg.angle}deg, ${bg.stops
          .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
          .join(', ')})`,
      };
    case 'image':
      return {
        backgroundColor: '#ffffff',
        backgroundImage: resolvedImage ? `url("${resolvedImage}")` : undefined,
        backgroundSize: bg.fit === 'tile' ? 'auto' : bg.fit,
        backgroundRepeat: bg.fit === 'tile' ? 'repeat' : 'no-repeat',
        backgroundPosition: 'center',
      };
    case 'pattern': {
      const { fg, bg: base } = bg;
      const patterns: Record<typeof bg.pattern, CSSProperties> = {
        dots: {
          backgroundImage: `radial-gradient(${fg} 3px, transparent 3.5px)`,
          backgroundSize: '40px 40px',
        },
        grid: {
          backgroundImage: `linear-gradient(${fg} 2px, transparent 2px), linear-gradient(90deg, ${fg} 2px, transparent 2px)`,
          backgroundSize: '60px 60px',
        },
        stripes: {
          backgroundImage: `repeating-linear-gradient(45deg, ${fg} 0 12px, transparent 12px 36px)`,
        },
        lines: {
          // Ruled notebook paper.
          backgroundImage: `linear-gradient(transparent 0 calc(100% - 3px), ${fg} calc(100% - 3px))`,
          backgroundSize: '100% 64px',
        },
        checks: {
          backgroundImage: `conic-gradient(${fg} 25%, transparent 0 50%, ${fg} 0 75%, transparent 0)`,
          backgroundSize: '80px 80px',
        },
      };
      return { backgroundColor: base, ...patterns[bg.pattern] };
    }
  }
}

/** Background shown on a slide: its own, else its layout's, else the master's. */
export function resolveBackground(deck: Presentation, slide: Slide): Background | undefined {
  if (slide.background) return slide.background;
  const layout = deck.layouts.find((l) => l.id === slide.layoutId);
  if (layout?.background) return layout.background;
  const master = deck.masters.find((m) => m.id === layout?.masterId) ?? deck.masters[0];
  return master?.background;
}

export function textCss(style: TextStyle): CSSProperties {
  const deco = [style.underline && 'underline', style.strike && 'line-through']
    .filter(Boolean)
    .join(' ');
  return {
    fontFamily: `"${style.fontFamily}", system-ui, sans-serif`,
    fontSize: style.fontSize,
    color: style.color,
    fontWeight: style.bold ? 700 : 400,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: deco || 'none',
    textAlign: style.align,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing ? `${style.letterSpacing}px` : undefined,
    ...(style.columns && style.columns > 1 ? ({ '--sc-cols': style.columns } as CSSProperties) : {}),
    ...(style.outline
      ? ({ WebkitTextStroke: `${style.outline.width}px ${style.outline.color}`, paintOrder: 'stroke fill' } as CSSProperties)
      : {}),
    justifyContent:
      style.verticalAlign === 'middle'
        ? 'center'
        : style.verticalAlign === 'bottom'
          ? 'flex-end'
          : 'flex-start',
  };
}

/** CSS for shadow / glow / reflection / 3D rotation. */
export function effectsCss(fx: Effects | undefined): CSSProperties {
  if (!fx) return {};
  const filters: string[] = [];
  if (fx.shadow)
    filters.push(
      `drop-shadow(${fx.shadow.x}px ${fx.shadow.y}px ${fx.shadow.blur}px ${fx.shadow.color})`,
    );
  if (fx.glow) filters.push(`drop-shadow(0 0 ${fx.glow.radius}px ${fx.glow.color})`);
  const css: CSSProperties = {};
  if (filters.length) css.filter = filters.join(' ');
  if (fx.reflection) {
    (css as Record<string, unknown>).WebkitBoxReflect =
      `below ${fx.reflection.distance}px linear-gradient(transparent ${Math.round(
        (1 - fx.reflection.opacity) * 100,
      )}%, rgba(255,255,255,0.6))`;
  }
  if (fx.rotate3d) {
    css.transform = `perspective(${fx.rotate3d.perspective}px) rotateX(${fx.rotate3d.x}deg) rotateY(${fx.rotate3d.y}deg)`;
  }
  return css;
}

export const isEmptyHtml = (html: string | undefined) =>
  !html || html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim() === '';

/** CSS filter for image adjustments and filter presets. */
export function filterCss(f: ImageElement['filters'] | undefined): string {
  if (!f) return '';
  const t = f.temperature ?? 0;
  return [
    f.brightness != null && f.brightness !== 1 && `brightness(${f.brightness})`,
    f.contrast != null && f.contrast !== 1 && `contrast(${f.contrast})`,
    f.saturation != null && f.saturation !== 1 && `saturate(${f.saturation})`,
    f.grayscale ? `grayscale(${f.grayscale})` : '',
    f.sepia ? `sepia(${f.sepia})` : '',
    t > 0 ? `sepia(${(t * 0.35).toFixed(2)}) saturate(${(1 + t * 0.3).toFixed(2)})` : '',
    t < 0 ? `hue-rotate(${(-t * 18).toFixed(0)}deg) saturate(${(1 + t * 0.15).toFixed(2)})` : '',
    f.hue ? `hue-rotate(${f.hue}deg)` : '',
    f.blur ? `blur(${f.blur}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

