import { Page } from './builder';
import { accentBar, blobs, numbered } from './kit';
import type { DesignTemplate } from './types';

const WHITE = { kind: 'solid' as const, color: '#ffffff' };

export const PHOTO: DesignTemplate[] = [
  {
    id: 'photo-collage', name: 'Photo Collage', group: 'Photo Editor', format: 'photo-square', styles: ['mono', 'pastel'],
    description: 'Five photo frames in a magazine grid with a caption.', tags: 'collage grid photos album',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      const g = 0.02;
      p.frame([g, g, 0.6 - g * 1.5, 0.62 - g * 1.5], 'rect');
      p.frame([0.6 + g / 2, g, 0.4 - g * 1.5, 0.31 - g * 1.5], 'rect');
      p.frame([0.6 + g / 2, 0.31 + g / 2, 0.4 - g * 1.5, 0.31 - g], 'rect');
      p.frame([g, 0.62 + g / 2, 0.33 - g * 1.5, 0.38 - g * 1.5], 'rect');
      p.frame([0.33 + g / 2, 0.62 + g / 2, 0.33 - g, 0.38 - g * 1.5], 'rect');
      p.shape('rect', [0.66 + g / 2, 0.62 + g / 2, 0.34 - g * 1.5, 0.38 - g * 1.5], ctx.s.theme.colors.accent1, { name: 'Caption box' });
      p.text('Caption', 'Weekend\nin the city', [0.69, 0.66, 0.28, 0.3], { size: 70, font: 'heading', bold: true, color: '#ffffff', valign: 'middle' });
      return [p];
    },
  },
  {
    id: 'polaroid', name: 'Polaroid Frame', group: 'Photo Editor', format: 'photo-portrait', styles: ['storybook', 'crayon'],
    description: 'An instant-photo frame with a handwritten caption.', tags: 'polaroid instant retro memory frame',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.shape('rect', [0.12, 0.08, 0.76, 0.82], '#ffffff', { shadow: true, rotation: -3, name: 'Polaroid paper' });
      p.frame([0.17, 0.13, 0.66, 0.58], 'rect', { rotation: -3 });
      p.text('Caption', 'Best day ever ♥', [0.17, 0.74, 0.66, 0.1], { size: 90, font: 'Caveat', color: '#1f2937', align: 'center', valign: 'middle', rotation: -3 });
      p.shape('rect', [0.42, 0.05, 0.16, 0.05], '#fde68a', { rotation: 4, fillOpacity: 0.85, name: 'Tape' });
      return [p];
    },
  },
  {
    id: 'before-after', name: 'Before & After', group: 'Photo Editor', format: 'photo-landscape', styles: ['tech', 'sage'],
    description: 'Two photos side by side with labels.', tags: 'before after comparison makeover transformation',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.frame([0, 0, 0.497, 1], 'rect');
      p.frame([0.503, 0, 0.497, 1], 'rect');
      p.shape('roundRect', [0.03, 0.05, 0.16, 0.09], '#111827', { text: 'BEFORE', textOpts: { size: 40 }, name: 'Label' });
      p.shape('roundRect', [0.81, 0.05, 0.16, 0.09], ctx.s.theme.colors.accent1, { text: 'AFTER', textOpts: { size: 40 }, name: 'Label' });
      p.shape('ellipse', [0.465, 0.44, 0.07, 0.07], '#ffffff', { square: true, shadow: true, text: '↔', textOpts: { size: 50, color: '#111827' }, name: 'Divider handle' });
      return [p];
    },
  },
  {
    id: 'photo-quote', name: 'Photo with Quote', group: 'Photo Editor', format: 'photo-portrait', styles: ['mono', 'forest'],
    description: 'Full-bleed photo with a dark overlay and big quote.', tags: 'quote overlay text on photo inspiration',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.frame([0, 0, 1, 1], 'rect');
      p.shape('rect', [0, 0.45, 1, 0.55], '#000000', { fillOpacity: 0.45, name: 'Overlay' });
      p.text('Quote', '“Go where you feel most alive.”', [0.08, 0.55, 0.84, 0.25], { size: 110, font: 'heading', bold: true, color: '#ffffff', valign: 'middle' });
      p.text('Author', '— Your Name', [0.08, 0.82, 0.84, 0.06], { size: 40, color: '#e5e7eb' });
      return [p];
    },
  },
  {
    id: 'moodboard', name: 'Moodboard', group: 'Photo Editor', format: 'photo-landscape', styles: ['sage', 'coral'],
    description: 'Mixed photo shapes, a colour palette and keywords.', tags: 'moodboard inspiration palette brand aesthetic',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.title('Moodboard', [0.04, 0.05, 0.4, 0.1], { size: 90 });
      p.text('Keywords', 'calm · natural · warm · handmade', [0.04, 0.16, 0.4, 0.06], { size: 36 });
      p.frame([0.04, 0.27, 0.26, 0.66], 'roundRect');
      p.frame([0.32, 0.27, 0.2, 0.3], 'ellipse');
      p.frame([0.32, 0.6, 0.2, 0.33], 'rect');
      p.frame([0.54, 0.05, 0.42, 0.52], 'roundRect');
      const c = ctx.s.theme.colors;
      [c.accent1, c.accent2, c.accent3, c.accent4, ctx.s.card].forEach((col, i) => {
        p.shape('ellipse', [0.55 + i * 0.085, 0.63, 0.07, 0.07], col, { square: true, stroke: '#e5e7eb', sw: 2, name: 'Palette swatch' });
        p.text('Hex', col.toUpperCase(), [0.54 + i * 0.085, 0.75, 0.09, 0.04], { size: 18, align: 'center' });
      });
      p.text('Note', 'Drop photos into the frames; click a swatch to reuse its colour.', [0.55, 0.83, 0.41, 0.1], { size: 26 });
      return [p];
    },
  },
];

export const PRESENTATION: DesignTemplate[] = [
  {
    id: 'mobile-pitch', name: 'Mobile-first Pitch', group: 'Presentation', format: 'pres-mobile', styles: ['aurora', 'coral'],
    description: 'A vertical deck made for phones: cover, problem, solution, ask.', tags: 'pitch startup vertical mobile deck',
    build: (ctx) => {
      const a = new Page(ctx, 'cover');
      blobs(a);
      a.text('Kicker', 'PITCH 2026', [0.1, 0.3, 0.8, 0.04], { size: 44, bold: true, ls: 8, color: a.accent, align: 'center' });
      a.title('Brightly', [0.1, 0.35, 0.8, 0.14], { size: 200, align: 'center', valign: 'middle' });
      a.text('Subtitle', 'The planner that plans with you', [0.1, 0.5, 0.8, 0.06], { size: 50, align: 'center' });
      const b = new Page(ctx, 'content');
      b.text('Kicker', 'THE PROBLEM', [0.1, 0.1, 0.8, 0.04], { size: 40, bold: true, ls: 6, color: b.accent });
      b.title('People spend 4 hours a week planning', [0.1, 0.15, 0.8, 0.22], { size: 110 });
      b.frame([0.1, 0.42, 0.8, 0.45], 'roundRect');
      const c = new Page(ctx, 'content');
      c.text('Kicker', 'OUR SOLUTION', [0.1, 0.1, 0.8, 0.04], { size: 40, bold: true, ls: 6, color: c.accent });
      c.title('A plan in 10 seconds', [0.1, 0.15, 0.8, 0.14], { size: 110 });
      numbered(c, ['Add your tasks', 'Brightly sorts your day', 'Get gentle reminders'], [0.1, 0.36, 0.8, 0.45], { size: 54 });
      const d = new Page(ctx, 'cover');
      d.title('Raising $500k', [0.1, 0.32, 0.8, 0.14], { size: 150, align: 'center', valign: 'middle' });
      d.text('Use', 'to reach 100,000 users in 12 months', [0.1, 0.47, 0.8, 0.08], { size: 50, align: 'center' });
      d.button('hello@brightly.app', [0.2, 0.62, 0.6, 0.06]);
      return [a, b, c, d];
    },
  },
  {
    id: 'big-type-keynote', name: 'Big Type Keynote', group: 'Presentation', format: 'pres-16x9', styles: ['mono', 'magenta'],
    description: 'Huge words, one idea per slide: for confident talks.', tags: 'keynote talk minimal typography',
    build: (ctx) => {
      const lines: [string, string, 'cover' | 'content'][] = [
        ['Less, but better.', 'A talk about focus', 'cover'],
        ['1 idea', 'per slide', 'content'],
        ['80%', 'of results come from 20% of the work', 'content'],
        ['Start today.', 'Pick one thing and finish it.', 'cover'],
      ];
      return lines.map(([big, small, bg]) => {
        const p = new Page(ctx, bg);
        p.title(big, [0.07, 0.1, 0.86, 0.53], { size: 240, valign: 'bottom', lh: 1.05 });
        accentBar(p, 0.07, 0.66, 0.1);
        p.text('Subtitle', small, [0.07, 0.69, 0.86, 0.1], { size: 54 });
        return p;
      });
    },
  },
];
