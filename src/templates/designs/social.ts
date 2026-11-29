import { Page, bullets } from './builder';
import { accentBar, badge, blobs, footerNote, hero, infoRows, numbered, stars } from './kit';
import type { DesignTemplate } from './types';

export const SOCIAL: DesignTemplate[] = [
  {
    id: 'grand-opening', name: 'Grand Opening', group: 'Social Media', format: 'ig-post', styles: ['sunset', 'forest'],
    description: 'Announce a new shop or café with a photo, date and address.', tags: 'store cafe launch open instagram',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      hero(p, { kicker: "We're open!", title: 'Grand Opening', sub: 'Saturday from 10 AM · Free coffee for the first 50 guests', cta: '123 Main Street', photo: 'ellipse' });
      return [p];
    },
  },
  {
    id: 'flash-sale', name: 'Flash Sale', group: 'Social Media', format: 'ig-portrait', styles: ['magenta', 'tech'],
    description: 'Bold discount post with a big badge and promo code.', tags: 'discount offer promo shop instagram',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p, p.c.accent2, p.c.accent3);
      p.text('Kicker', 'THIS WEEKEND ONLY', [0.08, 0.08, 0.84, 0.05], { size: 36, bold: true, ls: 6, color: p.sub, align: 'center' });
      p.title('Flash Sale', [0.08, 0.14, 0.84, 0.16], { size: 160, align: 'center', valign: 'middle' });
      badge(p, '50%\nOFF', [0.27, 0.33, 0.46, 0.46], p.c.accent1);
      p.text('Details', 'On everything in store and online', [0.1, 0.72, 0.8, 0.06], { size: 40, align: 'center' });
      p.shape('roundRect', [0.22, 0.8, 0.56, 0.07], 'transparent', { stroke: p.ink, sw: 4, text: 'Use code SAVE50', textOpts: { color: p.ink, size: 34 }, name: 'Code' });
      footerNote(p, 'yourshop.com');
      return [p];
    },
  },
  {
    id: 'quote-day', name: 'Quote of the Day', group: 'Social Media', format: 'ig-post', styles: ['sage', 'mono'],
    description: 'A clean quote card with a big quotation mark.', tags: 'motivation inspiration words',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.text('Quote mark', '“', [0.08, 0.02, 0.3, 0.34], { size: 340, font: 'heading', color: p.accent, lh: 1 });
      p.text('Quote', 'Small steps every day add up to big results.', [0.1, 0.28, 0.8, 0.4], { size: 84, font: 'heading', color: p.ink, lh: 1.15, valign: 'middle' });
      accentBar(p, 0.1, 0.74, 0.12);
      p.text('Author', 'Your Name', [0.1, 0.77, 0.8, 0.07], { size: 38, bold: true, color: p.ink });
      footerNote(p, '@yourhandle', 'left');
      return [p];
    },
  },
  {
    id: 'tips-carousel', name: 'Tips Carousel', group: 'Social Media', format: 'ig-portrait', styles: ['coral', 'ocean'],
    description: 'A 4-slide swipeable carousel: cover, tips and a save-this ending.', tags: 'carousel educational how to swipe',
    build: (ctx) => {
      const cover = new Page(ctx, 'cover');
      blobs(cover);
      cover.text('Kicker', 'SWIPE FOR', [0.1, 0.24, 0.8, 0.06], { size: 40, bold: true, ls: 6, color: cover.sub, align: 'center' });
      cover.title('5 Tips to Stay Productive', [0.1, 0.31, 0.8, 0.32], { size: 140, align: 'center', valign: 'middle' });
      cover.text('Arrow', '→', [0.4, 0.7, 0.2, 0.1], { size: 120, color: cover.accent, align: 'center' });
      const tips = [
        ['Plan tomorrow tonight', 'Write your top three tasks before bed.'],
        ['Work in short sprints', '25 minutes of focus, then a 5-minute break.'],
        ['Silence notifications', 'Check messages at set times instead.'],
        ['Move every hour', 'A short walk resets your attention.'],
      ];
      const pages = [0, 2].map((start) => {
        const p = new Page(ctx, 'content');
        tips.slice(start, start + 2).forEach(([t, d], i) => {
          const y = 0.1 + i * 0.42;
          p.text('Number', String(start + i + 1).padStart(2, '0'), [0.1, y, 0.3, 0.12], { size: 130, font: 'heading', bold: true, color: p.accent });
          p.title(t, [0.1, y + 0.13, 0.8, 0.12], { size: 70 });
          p.text('Detail', d, [0.1, y + 0.26, 0.8, 0.1], { size: 40 });
        });
        footerNote(p, `${start / 2 + 2} / 4`, 'right');
        return p;
      });
      const end = new Page(ctx, 'cover');
      end.title('Tip 5: Rest is part of the plan', [0.1, 0.22, 0.8, 0.26], { size: 110, align: 'center', valign: 'middle' });
      end.text('Ask', 'Which tip will you try first? Tell us below.', [0.12, 0.52, 0.76, 0.1], { size: 42, align: 'center' });
      end.button('Save this post', [0.28, 0.7, 0.44, 0.07]);
      return [cover, ...pages, end];
    },
  },
  {
    id: 'event-story', name: 'Event Story', group: 'Social Media', format: 'story', styles: ['aurora', 'teal'],
    description: 'Vertical story announcing a live event with a big date.', tags: 'workshop webinar live story reel tiktok',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      p.text('Kicker', 'LIVE WORKSHOP', [0.1, 0.1, 0.8, 0.04], { size: 46, bold: true, ls: 8, color: p.sub, align: 'center' });
      p.title('Design Your Dream Week', [0.1, 0.16, 0.8, 0.2], { size: 150, align: 'center', valign: 'middle' });
      p.card([0.22, 0.42, 0.56, 0.22]);
      p.text('Month', 'MARCH', [0.22, 0.44, 0.56, 0.04], { size: 48, bold: true, ls: 6, color: p.accent, align: 'center' });
      p.text('Day', '14', [0.22, 0.48, 0.56, 0.12], { size: 300, font: 'heading', bold: true, color: p.ctx.s.cardText, align: 'center', valign: 'middle', lh: 1 });
      infoRows(p, [['🕖', '7:00 PM'], ['📍', 'Online · free']], [0.15, 0.68, 0.7, 0.1], { size: 48, align: 'center', color: p.sub });
      p.button('Tap the link to join', [0.2, 0.84, 0.6, 0.055]);
      return [p];
    },
  },
  {
    id: 'product-story', name: 'New Arrival Story', group: 'Social Media', format: 'story', styles: ['mono', 'coral'],
    description: 'Show off a product with a photo, name and price tag.', tags: 'shop product launch price story',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.frame([0.08, 0.06, 0.84, 0.5], 'roundRect');
      badge(p, 'NEW', [0.7, 0.04, 0.2, 0.2], p.c.accent1);
      p.text('Kicker', 'JUST ARRIVED', [0.1, 0.6, 0.8, 0.035], { size: 42, bold: true, ls: 6, color: p.accent });
      p.title('The Everyday Tote', [0.1, 0.64, 0.8, 0.1], { size: 120 });
      p.text('Detail', 'Light, roomy and made to last.', [0.1, 0.75, 0.8, 0.05], { size: 46 });
      p.shape('roundRect', [0.1, 0.83, 0.32, 0.06], p.ink, { text: '$49', textOpts: { size: 60, color: p.dark ? '#111827' : '#ffffff', font: 'heading' }, name: 'Price' });
      p.text('Shop', 'Shop now →', [0.48, 0.83, 0.42, 0.06], { size: 46, bold: true, color: p.ink, valign: 'middle' });
      return [p];
    },
  },
  {
    id: 'hiring-post', name: "We're Hiring", group: 'Social Media', format: 'fb-post', styles: ['corporate', 'sunset'],
    description: 'Job post with the role, perks and how to apply.', tags: 'job career recruit facebook linkedin',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      p.text('Kicker', "WE'RE HIRING", [0.06, 0.12, 0.5, 0.1], { size: 34, bold: true, ls: 6, color: p.accent });
      p.title('Junior Designer', [0.06, 0.24, 0.52, 0.3], { size: 110, valign: 'middle' });
      p.text('Perks', bullets(['Remote friendly', 'Learning budget', 'Flexible hours']), [0.06, 0.56, 0.5, 0.28], { size: 34, html: true });
      p.card([0.62, 0.18, 0.32, 0.64]);
      p.text('Apply', 'Apply by\nApril 30', [0.64, 0.25, 0.28, 0.3], { size: 60, font: 'heading', bold: true, color: p.ctx.s.cardText, align: 'center', valign: 'middle' });
      p.button('jobs@company.com', [0.65, 0.62, 0.26, 0.12]);
      return [p];
    },
  },
  {
    id: 'podcast-episode', name: 'Podcast Episode', group: 'Social Media', format: 'li-post', styles: ['tech', 'magenta'],
    description: 'Promote a new episode with the guest photo and title.', tags: 'podcast audio interview guest',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.text('Show', 'THE MORNING SHOW · EPISODE 12', [0.08, 0.07, 0.84, 0.05], { size: 32, bold: true, ls: 4, color: p.accent, align: 'center' });
      p.shape('ellipse', [0.28, 0.15, 0.44, 0.44], p.c.accent2, { square: true, name: 'Decor ring', fillOpacity: 0.25 });
      p.frame([0.31, 0.18, 0.38, 0.38], 'ellipse', { square: true, name: 'Guest photo' });
      p.title('How to Build Habits That Stick', [0.08, 0.6, 0.84, 0.2], { size: 90, align: 'center', valign: 'middle' });
      p.text('Guest', 'with Guest Name', [0.08, 0.8, 0.84, 0.05], { size: 40, align: 'center' });
      p.text('Listen', '🎧  Listen on your favourite app', [0.08, 0.88, 0.84, 0.05], { size: 34, bold: true, color: p.ink, align: 'center' });
      return [p];
    },
  },
  {
    id: 'yt-thumbnail', name: 'Video Thumbnail', group: 'Social Media', format: 'yt-thumb', styles: ['sunset', 'tech'],
    description: 'High-contrast thumbnail with huge words and a face photo.', tags: 'youtube thumbnail vlog challenge',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.frame([0.56, 0.06, 0.4, 0.88], 'ellipse', { name: 'Face photo' });
      p.text('Hook', 'I TRIED IT\nFOR 30 DAYS', [0.04, 0.12, 0.56, 0.62], { size: 200, font: 'heading', bold: true, color: p.ink, lh: 1, valign: 'middle' });
      p.shape('roundRect', [0.04, 0.76, 0.3, 0.14], p.c.accent1, { text: 'THE RESULTS', textOpts: { size: 50, font: 'heading' }, rotation: -3, name: 'Label' });
      p.shape('arrowRight', [0.42, 0.72, 0.14, 0.16], p.c.accent2, { rotation: -20, name: 'Decor arrow' });
      return [p];
    },
  },
  {
    id: 'yt-banner', name: 'Channel Banner', group: 'Social Media', format: 'yt-banner', styles: ['aurora', 'forest'],
    description: 'Channel art with the text kept in the safe middle area.', tags: 'youtube channel art banner creator',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      // Text stays inside the middle 1546×423 px area that every device shows.
      p.title('Your Channel Name', [0.22, 0.38, 0.56, 0.14], { size: 150, align: 'center', valign: 'middle' });
      p.text('Tagline', 'Easy recipes · Kitchen tips · New videos every Tuesday', [0.22, 0.52, 0.56, 0.07], { size: 52, align: 'center', valign: 'middle' });
      return [p];
    },
  },
  {
    id: 'fb-cover-business', name: 'Business Cover', group: 'Social Media', format: 'fb-cover', styles: ['ocean', 'sage'],
    description: 'Page cover with business name, tagline and contact line.', tags: 'facebook cover page header business',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      p.frame([0.62, 0.12, 0.32, 0.76], 'roundRect');
      p.title('Bloom Studio', [0.06, 0.2, 0.52, 0.32], { size: 170, valign: 'middle' });
      p.text('Tagline', 'Fresh flowers for every moment', [0.06, 0.52, 0.52, 0.14], { size: 64 });
      p.text('Contact', 'Open daily 9–6 · bloomstudio.com', [0.06, 0.72, 0.52, 0.1], { size: 44, bold: true, color: p.accent });
      return [p];
    },
  },
  {
    id: 'li-banner-pro', name: 'Professional Banner', group: 'Social Media', format: 'li-banner', styles: ['corporate', 'mono'],
    description: 'Profile banner with your focus areas and website.', tags: 'linkedin profile header career',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.shape('rect', [0, 0, 0.012, 1], p.c.accent1, { name: 'Decor bar' });
      // Leave the left third clear: the profile photo covers it.
      p.title('Helping teams ship better products', [0.36, 0.18, 0.6, 0.4], { size: 200, valign: 'middle' });
      p.text('Focus', 'Product design · UX research · Workshops', [0.36, 0.6, 0.6, 0.2], { size: 90, color: p.accent, bold: true });
      return [p];
    },
  },
  {
    id: 'pin-guide', name: 'Guide Pin', group: 'Social Media', format: 'pin', styles: ['sage', 'coral'],
    description: 'Tall pin with a photo, a guide title and three points.', tags: 'pinterest guide blog plants recipe',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.frame([0, 0, 1, 0.42], 'rect');
      p.shape('rect', [0.08, 0.38, 0.84, 0.18], p.ctx.s.card, { shadow: true, name: 'Card' });
      p.title('The Easy Guide to Indoor Plants', [0.12, 0.395, 0.76, 0.15], { size: 90, color: p.ctx.s.cardText, align: 'center', valign: 'middle' });
      numbered(p, ['Pick plants that like your light', 'Water less than you think', 'Feed them in spring'], [0.1, 0.6, 0.8, 0.28], { size: 44 });
      footerNote(p, 'yourblog.com');
      return [p];
    },
  },
  {
    id: 'x-announcement', name: 'Big Announcement', group: 'Social Media', format: 'x-post', styles: ['tech', 'aurora'],
    description: 'Short, punchy announcement image for a post.', tags: 'twitter x news update launch',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      hero(p, { kicker: 'Big news', title: 'Our app is now on Android', sub: 'Download it free and pick up right where you left off.', cta: 'Get the app', photo: 'roundRect' });
      return [p];
    },
  },
  {
    id: 'giveaway', name: 'Giveaway', group: 'Social Media', format: 'ig-post', styles: ['rainbow', 'magenta'],
    description: 'Contest post with three easy steps to enter.', tags: 'contest win prize instagram',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p, p.c.accent3, p.c.accent2);
      p.title('GIVEAWAY', [0.08, 0.07, 0.84, 0.17], { size: 180, align: 'center', valign: 'middle' });
      p.text('Prize', 'Win a cozy weekend bundle!', [0.08, 0.24, 0.84, 0.07], { size: 52, align: 'center', bold: true, color: p.accent });
      p.card([0.1, 0.35, 0.8, 0.44]);
      numbered(p, ['Follow our account', 'Like this post', 'Tag two friends'], [0.15, 0.39, 0.7, 0.36], { size: 46 });
      p.els.slice(-6).forEach((e) => e.type === 'text' && (e.style.color = p.ctx.s.cardText));
      p.text('Ends', 'Winner announced Friday · Good luck!', [0.08, 0.84, 0.84, 0.06], { size: 38, align: 'center' });
      return [p];
    },
  },
  {
    id: 'testimonial', name: 'Customer Review', group: 'Social Media', format: 'ig-post', styles: ['classroom', 'ocean'],
    description: 'Five-star review card with the customer photo and name.', tags: 'review testimonial feedback rating',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.card([0.08, 0.1, 0.84, 0.8]);
      stars(p, [0.1, 0.16, 0.8, 0.08]);
      p.text('Review', '“The best service I have had in years. Friendly, fast and everything arrived perfect.”', [0.14, 0.28, 0.72, 0.32], { size: 56, font: 'heading', color: p.ctx.s.cardText, align: 'center', valign: 'middle', italic: true });
      p.frame([0.43, 0.63, 0.14, 0.14], 'ellipse', { square: true, name: 'Customer photo' });
      p.text('Name', 'Jamie R. · Verified customer', [0.14, 0.79, 0.72, 0.06], { size: 34, bold: true, color: p.ctx.s.cardText, align: 'center' });
      return [p];
    },
  },
];
