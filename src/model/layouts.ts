import { nanoid } from 'nanoid';
import type { Layout, PlaceholderRole, Size, TextElement, TextStyle, Theme } from './types';

export const TITLE_LAYOUT_ID = 'layout-title';
export const DEFAULT_LAYOUT_ID = 'layout-title-content';

export const PLACEHOLDER_PROMPTS: Record<PlaceholderRole, string> = {
  title: 'Click to add title',
  subtitle: 'Click to add subtitle',
  body: 'Click to add text',
  body2: 'Click to add text',
  footer: 'Footer',
};

/** Rectangle in fractions of the slide size. */
type Frac = [x: number, y: number, w: number, h: number];

function placeholder(
  role: PlaceholderRole,
  frac: Frac,
  size: Size,
  theme: Theme,
  style: Partial<TextStyle>,
): TextElement {
  const [fx, fy, fw, fh] = frac;
  const scale = size.h / 1080; // font sizes are authored for a 1080px-tall slide
  return {
    id: nanoid(10),
    type: 'text',
    name: role === 'title' ? 'Title' : role === 'subtitle' ? 'Subtitle' : 'Content',
    placeholder: role,
    x: Math.round(fx * size.w),
    y: Math.round(fy * size.h),
    w: Math.round(fw * size.w),
    h: Math.round(fh * size.h),
    rotation: 0,
    opacity: 1,
    html: '',
    style: {
      fontFamily: theme.fonts.body,
      color: theme.colors.text,
      align: 'left',
      verticalAlign: 'top',
      lineHeight: 1.3,
      letterSpacing: 0,
      ...style,
      fontSize: Math.round((style.fontSize ?? 40) * scale),
    },
  };
}

export function builtInLayouts(masterId: string, size: Size, theme: Theme): Layout[] {
  const heading: Partial<TextStyle> = {
    fontFamily: theme.fonts.heading,
    color: theme.colors.heading,
    bold: true,
  };
  const P = (role: PlaceholderRole, frac: Frac, style: Partial<TextStyle>) =>
    placeholder(role, frac, size, theme, style);
  const titleBar = (): TextElement =>
    P('title', [0.06, 0.07, 0.88, 0.16], { ...heading, fontSize: 64, verticalAlign: 'middle' });

  const layouts: Omit<Layout, 'masterId' | 'elements'>[] = [
    {
      id: TITLE_LAYOUT_ID,
      name: 'Title Slide',
      placeholders: [
        P('title', [0.1, 0.28, 0.8, 0.24], {
          ...heading,
          fontSize: 96,
          align: 'center',
          verticalAlign: 'bottom',
        }),
        P('subtitle', [0.15, 0.56, 0.7, 0.14], { fontSize: 40, align: 'center' }),
      ],
    },
    {
      id: DEFAULT_LAYOUT_ID,
      name: 'Title and Content',
      placeholders: [titleBar(), P('body', [0.06, 0.27, 0.88, 0.64], { fontSize: 40 })],
    },
    {
      id: 'layout-section',
      name: 'Section Header',
      placeholders: [
        P('title', [0.08, 0.36, 0.84, 0.2], { ...heading, fontSize: 88, verticalAlign: 'bottom' }),
        P('subtitle', [0.08, 0.58, 0.84, 0.12], { fontSize: 36 }),
      ],
    },
    {
      id: 'layout-two-content',
      name: 'Two Content',
      placeholders: [
        titleBar(),
        P('body', [0.06, 0.27, 0.43, 0.64], { fontSize: 36 }),
        P('body2', [0.51, 0.27, 0.43, 0.64], { fontSize: 36 }),
      ],
    },
    {
      id: 'layout-comparison',
      name: 'Comparison',
      placeholders: [
        titleBar(),
        P('subtitle', [0.06, 0.26, 0.43, 0.09], { fontSize: 40, bold: true }),
        P('body', [0.06, 0.36, 0.43, 0.55], { fontSize: 34 }),
        P('subtitle', [0.51, 0.26, 0.43, 0.09], { fontSize: 40, bold: true }),
        P('body2', [0.51, 0.36, 0.43, 0.55], { fontSize: 34 }),
      ],
    },
    { id: 'layout-title-only', name: 'Title Only', placeholders: [titleBar()] },
    { id: 'layout-blank', name: 'Blank', placeholders: [] },
  ];

  return layouts.map((l) => ({ ...l, masterId, elements: [] }));
}
