import { Page, type Ctx } from './builder';
import { accentBar, blobs, numbered } from './kit';
import type { DesignTemplate } from './types';

/** A scene that advances by itself after `ms`. */
const scene = (ctx: Ctx, ms: number, bg: 'cover' | 'content' | 'section' = 'cover') => {
  const p = new Page(ctx, bg);
  p.afterMs = ms;
  return p;
};

/** Big centred words for a scene. */
function words(p: Page, kicker: string | null, title: string, sub?: string) {
  const portrait = p.ctx.portrait;
  if (kicker) p.text('Kicker', kicker, [0.1, portrait ? 0.3 : 0.24, 0.8, 0.07], { size: 44, bold: true, ls: 6, color: p.accent, align: 'center', upper: true });
  p.title(title, [0.08, portrait ? 0.37 : 0.32, 0.84, portrait ? 0.22 : 0.3], { size: 150, align: 'center', valign: 'middle' });
  if (sub) p.text('Subtitle', sub, [0.12, portrait ? 0.6 : 0.64, 0.76, 0.1], { size: 46, align: 'center' });
}

export const VIDEO: DesignTemplate[] = [
  {
    id: 'promo-video', name: 'Product Promo Video', group: 'Video', format: 'video-hd', styles: ['aurora', 'tech'], video: true,
    description: 'Five animated scenes: hook, problem, solution, features and a call to action.', tags: 'ad commercial promo product marketing',
    build: (ctx) => {
      const a = scene(ctx, 2500);
      blobs(a);
      words(a, 'Introducing', 'Brightly', 'The planner that plans with you');
      const b = scene(ctx, 3000, 'content');
      words(b, 'Sound familiar?', 'Too many tasks.\nNot enough time.');
      const c = scene(ctx, 3500, 'content');
      c.frame([0.52, 0.12, 0.4, 0.76], 'roundRect');
      c.title('Meet your new daily plan', [0.07, 0.25, 0.4, 0.3], { size: 100, valign: 'middle' });
      c.text('Detail', 'Brightly sorts your day in seconds.', [0.07, 0.58, 0.4, 0.14], { size: 44 });
      const d = scene(ctx, 4000, 'content');
      d.title('Why people love it', [0.07, 0.1, 0.86, 0.14], { size: 90, align: 'center' });
      ['Smart reminders', 'Works offline', 'Free to start'].forEach((t, i) => {
        d.card([0.07 + i * 0.3, 0.32, 0.26, 0.5]);
        d.text('Icon', ['⏰', '📴', '🎁'][i], [0.07 + i * 0.3, 0.38, 0.26, 0.16], { size: 120, align: 'center' });
        d.text('Feature', t, [0.09 + i * 0.3, 0.58, 0.22, 0.14], { size: 50, bold: true, color: d.ctx.s.cardText, align: 'center', valign: 'middle' });
      });
      const e = scene(ctx, 4000);
      blobs(e);
      words(e, null, 'Try Brightly free', 'brightly.app');
      e.button('Download now', [0.38, 0.78, 0.24, 0.1]);
      return [a, b, c, d, e];
    },
  },
  {
    id: 'reel-intro', name: 'Reel Intro', group: 'Video', format: 'video-vertical', styles: ['magenta', 'sunset'], video: true,
    description: 'Four quick vertical scenes with bold words for reels and shorts.', tags: 'reel shorts tiktok vertical intro',
    build: (ctx) => {
      const lines: [string | null, string, string?][] = [
        ['Day 1', 'Learning to cook'],
        [null, 'Step 1:\nKeep it simple'],
        [null, 'Step 2:\nTaste as you go'],
        ['Follow along', 'See you tomorrow!', '@yourhandle'],
      ];
      return lines.map(([k, t, s], i) => {
        const p = scene(ctx, 2200, i % 2 ? 'content' : 'cover');
        if (i % 2 === 0) blobs(p);
        words(p, k, t, s);
        return p;
      });
    },
  },
  {
    id: 'countdown-video', name: 'Countdown Intro', group: 'Video', format: 'video-square', styles: ['tech', 'rainbow'], video: true,
    description: '3 · 2 · 1 countdown that ends on your title.', tags: 'countdown timer intro start event',
    build: (ctx) => {
      const nums = ['3', '2', '1'].map((n, i) => {
        const p = scene(ctx, 1000, 'cover');
        p.shape('ellipse', [0.2, 0.2, 0.6, 0.6], [p.c.accent1, p.c.accent2, p.c.accent3][i], { square: true, fillOpacity: 0.25, name: 'Decor ring' });
        p.text('Number', n, [0.2, 0.2, 0.6, 0.6], { size: 520, font: 'heading', bold: true, color: p.ink, align: 'center', valign: 'middle', lh: 1 });
        return p;
      });
      const end = scene(ctx, 3000, 'cover');
      blobs(end);
      words(end, "Let's begin", 'Welcome to the show');
      return [...nums, end];
    },
  },
  {
    id: 'memories-video', name: 'Memories Slideshow', group: 'Video', format: 'video-hd', styles: ['storybook', 'sage'], video: true,
    description: 'Photo scenes with captions: drop in your pictures and play.', tags: 'photos slideshow memories family trip wedding birthday',
    build: (ctx) => {
      const intro = scene(ctx, 3000);
      words(intro, 'Our year', 'Summer Memories', '2026');
      const captions = ['The first day at the beach', 'Finding the best ice cream', 'Sunsets every night', 'Friends who feel like family'];
      const shots = captions.map((t, i) => {
        const p = scene(ctx, 3500, 'content');
        const left = i % 2 === 0;
        p.frame([left ? 0.06 : 0.38, 0.08, 0.56, 0.84], 'roundRect');
        p.text('Caption', t, [left ? 0.66 : 0.06, 0.3, 0.28, 0.4], { size: 70, font: 'heading', color: p.ink, valign: 'middle', align: left ? 'left' : 'right' });
        return p;
      });
      const end = scene(ctx, 3500);
      words(end, null, 'Until next summer', '♥');
      return [intro, ...shots, end];
    },
  },
  {
    id: 'tutorial-intro', name: 'Tutorial Video', group: 'Video', format: 'video-hd', styles: ['ocean', 'corporate'], video: true,
    description: 'Title, what you will learn, three steps and a subscribe end card.', tags: 'how to tutorial lesson explainer youtube',
    build: (ctx) => {
      const a = scene(ctx, 3000);
      blobs(a);
      words(a, 'How to', 'Make Your First Website', 'in 10 minutes');
      const b = scene(ctx, 4000, 'content');
      b.title("What you'll learn", [0.08, 0.1, 0.84, 0.14], { size: 90 });
      accentBar(b, 0.08, 0.25);
      numbered(b, ['Choose a simple layout', 'Add your words and photos', 'Share it with one link'], [0.08, 0.32, 0.84, 0.56], { size: 54 });
      const steps = ['Choose a simple layout', 'Add your words and photos', 'Share it with one link'].map((t, i) => {
        const p = scene(ctx, 3000, 'section');
        p.text('Step', `STEP ${i + 1}`, [0.08, 0.3, 0.84, 0.1], { size: 60, bold: true, ls: 8, color: p.accent, align: 'center' });
        p.title(t, [0.08, 0.42, 0.84, 0.22], { size: 120, align: 'center', valign: 'middle' });
        return p;
      });
      const end = scene(ctx, 4000);
      words(end, 'Thanks for watching', 'Subscribe for more');
      end.button('Subscribe', [0.4, 0.78, 0.2, 0.1], '#ef4444');
      return [a, b, ...steps, end];
    },
  },
];
