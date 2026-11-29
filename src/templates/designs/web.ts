import { Page, type Ctx } from './builder';
import { stars } from './kit';
import type { DesignTemplate } from './types';

/**
 * Long pages are laid out in "rows": y and h are given in units of the page width (like CSS px
 * on a fixed-width page), then converted to fractions of the page height.
 */
class Rows {
  constructor(readonly p: Page) {}
  /** width-units → height fraction */
  y(u: number) {
    return (u * this.p.ctx.W) / this.p.ctx.H;
  }
  box(x: number, y: number, w: number, h: number): [number, number, number, number] {
    return [x, this.y(y), w, this.y(h)];
  }
}

function nav(p: Page, r: Rows, brand: string, links: string[], cta: string) {
  p.shape('rect', r.box(0, 0, 1, 0.06), p.dark ? 'rgba(0,0,0,0.15)' : '#ffffff', { name: 'Nav bar', fillOpacity: 0.9 });
  p.text('Logo', brand, r.box(0.05, 0.012, 0.3, 0.036), { size: 30, font: 'heading', bold: true, color: p.ink, valign: 'middle' });
  p.text('Links', links.join('      '), r.box(0.4, 0.012, 0.38, 0.036), { size: 18, color: p.sub, align: 'right', valign: 'middle' });
  p.button(cta, r.box(0.81, 0.012, 0.14, 0.036));
}
function features(p: Page, r: Rows, y: number, title: string, items: [string, string, string][]) {
  p.title(title, r.box(0.1, y, 0.8, 0.06), { size: 46, align: 'center', color: p.c.heading });
  items.forEach(([icon, t, d], i) => {
    const x = 0.05 + i * 0.31;
    p.card(r.box(x, y + 0.09, 0.28, 0.25), '#ffffff');
    p.text('Icon', icon, r.box(x, y + 0.11, 0.28, 0.06), { size: 50, align: 'center' });
    p.text('Feature', t, r.box(x + 0.02, y + 0.18, 0.24, 0.04), { size: 26, bold: true, color: '#111827', align: 'center' });
    p.text('Detail', d, r.box(x + 0.02, y + 0.225, 0.24, 0.1), { size: 18, color: '#4b5563', align: 'center' });
  });
}
function footer(p: Page, r: Rows, y: number, text: string) {
  p.shape('rect', r.box(0, y, 1, 0.12), '#111827', { name: 'Footer' });
  p.text('Footer', text, r.box(0.05, y + 0.035, 0.9, 0.05), { size: 18, color: '#d1d5db', align: 'center', valign: 'middle' });
}

function website(ctx: Ctx, o: { brand: string; links: string[]; cta: string; kicker: string; title: string; sub: string; features: [string, string, string][]; featureTitle: string; quote: string; who: string; band: string; bandCta: string; foot: string; gallery?: boolean }) {
  const p = new Page(ctx, { kind: 'solid', color: '#f8fafc' });
  const r = new Rows(p);
  const total = ctx.H / ctx.W; // page height in width-units
  // Section heights (width-units); spare space is shared out as gaps so the footer sits at the bottom.
  const hs = { hero: 0.62, features: 0.36, gallery: o.gallery ? 0.56 : 0, quote: 0.26, band: 0.26, foot: 0.12 };
  const used = Object.values(hs).reduce((a, b) => a + b, 0);
  const gaps = o.gallery ? 4 : 3;
  const gap = Math.max(0.03, (total - used) / gaps);

  // Hero on the style's cover colour.
  const cb = ctx.s.coverBg;
  const heroFill = cb.kind === 'solid' ? cb.color : cb.kind === 'gradient' ? cb.stops[0].color : cb.kind === 'pattern' ? cb.bg : ctx.s.theme.colors.accent1;
  p.shape('rect', r.box(0, 0, 1, hs.hero), heroFill, { name: 'Hero background' });
  const onHero = new Page(ctx, cb);
  nav(onHero, r, o.brand, o.links, o.cta);
  onHero.text('Kicker', o.kicker, r.box(0.06, 0.14, 0.5, 0.03), { size: 20, bold: true, ls: 4, color: onHero.c.accent2, upper: true });
  onHero.title(o.title, r.box(0.06, 0.18, 0.5, 0.2), { size: 80, valign: 'middle' });
  onHero.text('Subtitle', o.sub, r.box(0.06, 0.39, 0.46, 0.08), { size: 24, color: onHero.sub });
  onHero.button(o.cta, r.box(0.06, 0.49, 0.18, 0.05));
  onHero.frame(r.box(0.6, 0.12, 0.34, 0.42), 'roundRect');
  p.els.push(...onHero.els);

  let y = hs.hero + gap;
  features(p, r, y, o.featureTitle, o.features);
  y += hs.features + gap;
  if (o.gallery) {
    p.title('Recent work', r.box(0.1, y, 0.8, 0.06), { size: 46, align: 'center', color: '#111827' });
    for (let i = 0; i < 6; i++) p.frame(r.box(0.05 + (i % 3) * 0.31, y + 0.09 + Math.floor(i / 3) * 0.24, 0.28, 0.21), 'roundRect');
    y += hs.gallery + gap;
  }
  p.card(r.box(0.15, y, 0.7, hs.quote), '#ffffff');
  stars(p, r.box(0.15, y + 0.03, 0.7, 0.04));
  p.text('Quote', o.quote, r.box(0.2, y + 0.08, 0.6, 0.1), { size: 28, italic: true, color: '#1f2937', align: 'center', valign: 'middle' });
  p.text('Who', o.who, r.box(0.2, y + 0.19, 0.6, 0.04), { size: 20, bold: true, color: '#4b5563', align: 'center' });
  y += hs.quote + gap;
  const a = ctx.s.theme.colors.accent1;
  p.shape('rect', r.box(0, y, 1, hs.band), a, { name: 'CTA band' });
  p.text('CTA', o.band, r.box(0.1, y + 0.05, 0.8, 0.08), { size: 46, font: 'heading', bold: true, color: '#ffffff', align: 'center', valign: 'middle' });
  p.button(o.bandCta, r.box(0.4, y + 0.15, 0.2, 0.05), '#ffffff', a);
  footer(p, r, total - hs.foot, o.foot);
  return p;
}

/** Email: a 600 px-wide column (at 2×), centred on a light background. */
function email(ctx: Ctx, o: { brand: string; title: string; sub: string; body: string; cta: string; blocks?: [string, string][]; foot?: string }) {
  const p = new Page(ctx, { kind: 'solid', color: '#eef0f4' });
  const r = new Rows(p);
  const a = ctx.s.theme.colors.accent1;
  p.shape('rect', r.box(0.04, 0.04, 0.92, 0.14), a, { name: 'Header' });
  p.text('Brand', o.brand, r.box(0.08, 0.07, 0.84, 0.08), { size: 50, font: 'heading', bold: true, color: '#ffffff', align: 'center', valign: 'middle' });
  p.frame(r.box(0.04, 0.18, 0.92, 0.5), 'rect', { name: 'Hero image' });
  p.text('Title', o.title, r.box(0.1, 0.73, 0.8, 0.14), { size: 64, font: 'heading', bold: true, color: '#111827', align: 'center', valign: 'middle' });
  p.text('Subtitle', o.sub, r.box(0.1, 0.88, 0.8, 0.07), { size: 32, color: a, bold: true, align: 'center' });
  p.text('Body', o.body, r.box(0.1, 0.97, 0.8, 0.2), { size: 30, color: '#374151', align: 'center', lh: 1.5 });
  p.button(o.cta, r.box(0.3, 1.2, 0.4, 0.09), a);
  let y = 1.36;
  if (o.blocks) {
    o.blocks.forEach(([t, d], i) => {
      const x = 0.08 + i * 0.43;
      p.frame(r.box(x, y, 0.4, 0.28), 'roundRect');
      p.text('Block title', t, r.box(x, y + 0.3, 0.4, 0.05), { size: 32, bold: true, color: '#111827' });
      p.text('Block text', d, r.box(x, y + 0.36, 0.4, 0.09), { size: 24, color: '#4b5563' });
    });
    y += 0.5;
  }
  const fy = Math.min(y, ctx.H / ctx.W - 0.16);
  p.text('Footer', o.foot ?? 'You are receiving this because you signed up at yourbrand.com.\nUnsubscribe · View in browser', r.box(0.08, fy, 0.84, 0.1), { size: 20, color: '#6b7280', align: 'center' });
  // White email body behind everything, ending just after the footer.
  p.shape('rect', r.box(0.04, 0.04, 0.92, fy + 0.08), '#ffffff', { name: 'Email body' });
  p.els.unshift(p.els.pop()!);
  return p;
}

export const WEB: DesignTemplate[] = [
  {
    id: 'landing-page', name: 'Business Landing Page', group: 'Website', format: 'website', styles: ['aurora', 'ocean'],
    description: 'Nav, hero, features, testimonial, call to action and footer.', tags: 'website landing startup saas homepage',
    build: (ctx) => [website(ctx, { brand: 'Brightly', links: ['Features', 'Pricing', 'About'], cta: 'Start free', kicker: 'Plan less, do more', title: 'Your day, sorted in seconds', sub: 'Brightly turns your to-do list into a calm, realistic plan.', featureTitle: 'Everything you need', features: [['⏰', 'Smart reminders', 'Nudges at the right moment, never too many.'], ['📴', 'Works offline', 'Plan on the train, sync when you are back.'], ['🤝', 'Share with family', 'One shared list for the whole household.']], quote: '“I finally leave work on time. Brightly is the first planner that stuck.”', who: 'Maya, product manager', band: 'Ready for calmer days?', bandCta: 'Get started', foot: '© 2026 Brightly · Privacy · Terms · hello@brightly.app' })],
  },
  {
    id: 'portfolio-site', name: 'Portfolio Website', group: 'Website', format: 'website', styles: ['mono', 'coral'],
    description: 'Personal site with intro, services, a work gallery and contact.', tags: 'portfolio personal designer photographer freelancer',
    build: (ctx) => [website(ctx, { brand: 'Alex Rivera', links: ['Work', 'Services', 'Contact'], cta: 'Hire me', kicker: 'Designer & illustrator', title: 'I make brands feel friendly', sub: 'Logos, websites and illustrations for small businesses.', featureTitle: 'What I do', features: [['✏️', 'Brand identity', 'Logos, colours and type that fit you.'], ['🖥️', 'Web design', 'Simple sites that load fast and convert.'], ['🎨', 'Illustration', 'Custom drawings for packaging and books.']], quote: '“Alex understood our café instantly. Sales went up after the rebrand.”', who: 'Sam, owner of Corner Café', band: "Let's make something together", bandCta: 'Email me', foot: '© 2026 Alex Rivera · alex@studio.com', gallery: true })],
  },
  {
    id: 'event-site', name: 'Event Website', group: 'Website', format: 'website', styles: ['magenta', 'tech'],
    description: 'Conference or meetup page with agenda highlights and tickets.', tags: 'event conference meetup tickets summit',
    build: (ctx) => [website(ctx, { brand: 'Design Summit', links: ['Speakers', 'Agenda', 'Venue'], cta: 'Get tickets', kicker: 'Sept 18–19 · Lisbon', title: 'Two days of ideas, people and play', sub: '30 talks, 12 workshops and one rooftop party.', featureTitle: 'Why attend', features: [['🎤', 'Great speakers', 'Leaders from studios big and small.'], ['🛠️', 'Hands-on workshops', 'Leave with new skills, not just notes.'], ['🌇', 'Real connections', 'Meet 800 designers from 40 countries.']], quote: '“The best two days of my year. I came home full of ideas.”', who: 'Lina, attendee 2025', band: 'Early-bird tickets end Friday', bandCta: 'Book now', foot: '© 2026 Design Summit · hello@designsummit.org' })],
  },
  {
    id: 'store-page', name: 'Online Store Page', group: 'Website', format: 'website', styles: ['sage', 'sunset'],
    description: 'Shop homepage with product highlights and reviews.', tags: 'shop store ecommerce product online',
    build: (ctx) => [website(ctx, { brand: 'Clay & Co.', links: ['Shop', 'Story', 'Help'], cta: 'Shop now', kicker: 'Handmade ceramics', title: 'Everyday pieces, made by hand', sub: 'Mugs, bowls and plates thrown in our small studio.', featureTitle: 'Why people love us', features: [['🏺', 'Made by hand', 'Every piece is one of a kind.'], ['🚚', 'Free shipping', 'On orders over $50.'], ['♻️', 'Plastic-free', 'Packed with recycled paper.']], quote: '“My morning coffee tastes better in this mug. Beautiful work.”', who: 'Chris, verified buyer', band: 'New spring collection is here', bandCta: 'See the collection', foot: '© 2026 Clay & Co. · Shipping · Returns · Contact', gallery: true })],
  },
  {
    id: 'newsletter-email', name: 'Newsletter Email', group: 'Email', format: 'email', styles: ['ocean', 'forest'],
    description: 'Header, lead story, two article blocks and footer.', tags: 'newsletter email update monthly',
    build: (ctx) => [email(ctx, { brand: 'The Weekly Leaf', title: 'Spring is here: what to plant now', sub: 'Issue 24 · 5-minute read', body: 'This week: easy seeds for beginners, a balcony makeover, and our favourite tools under $20.', cta: 'Read the full story', blocks: [['Balcony makeover', 'How Jess turned 2 m² into a jungle.'], ['Tools under $20', 'Our team’s honest picks.']] })],
  },
  {
    id: 'promo-email', name: 'Sale Email', group: 'Email', format: 'email', styles: ['magenta', 'sunset'],
    description: 'Big offer, promo code and shop button.', tags: 'sale promo discount email marketing',
    build: (ctx) => [email(ctx, { brand: 'CLAY & CO.', title: '30% off everything this weekend', sub: 'Use code SPRING30 at checkout', body: 'Our biggest sale of the season ends Sunday at midnight. Free shipping on orders over $50.', cta: 'Shop the sale', blocks: [['Best-selling mugs', 'Back in stock in four new glazes.'], ['Gift sets', 'Ready to wrap and give.']] })],
  },
  {
    id: 'welcome-email', name: 'Welcome Email', group: 'Email', format: 'email', styles: ['aurora', 'classroom'],
    description: 'Warm welcome with three first steps.', tags: 'welcome onboarding signup email',
    build: (ctx) => [email(ctx, { brand: 'Brightly', title: 'Welcome aboard!', sub: "We're so glad you're here", body: 'Here is how to get the most out of your first week:\n1. Add your top three tasks\n2. Turn on smart reminders\n3. Invite someone you share plans with', cta: 'Open Brightly', foot: 'Questions? Just reply to this email: a real person will answer.' })],
  },
  {
    id: 'event-invite-email', name: 'Event Invitation Email', group: 'Email', format: 'email', styles: ['storybook', 'teal'],
    description: 'Invite with date, place and an RSVP button.', tags: 'invite event rsvp email party webinar',
    build: (ctx) => [email(ctx, { brand: 'You are invited', title: 'Summer Garden Party', sub: 'Saturday, July 12 · 4 PM · Rose Park', body: 'Join us for music, lemonade and good company. Bring a friend and a picnic blanket!', cta: 'RSVP now' })],
  },
];
