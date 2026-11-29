import { Page, bullets, type Ctx } from './builder';
import { accentBar, badge, blobs, footerNote, infoRows } from './kit';
import type { DesignTemplate } from './types';

/** Two-column price list: names on the left, prices on the right. */
function priceList(p: Page, heading: string, items: [string, string, string?][], [x, y, w, h]: [number, number, number, number]) {
  p.text('Section', heading, [x, y, w, 0.05], { size: 50, font: 'heading', bold: true, color: p.accent, upper: true, ls: 3 });
  const rh = (h - 0.06) / items.length;
  items.forEach(([name, price, desc], i) => {
    const ry = y + 0.06 + i * rh;
    p.text('Item', name, [x, ry, w * 0.78, rh * 0.5], { size: 36, bold: true, color: p.ink });
    if (desc) p.text('Description', desc, [x, ry + rh * 0.45, w * 0.78, rh * 0.45], { size: 26 });
    p.text('Price', price, [x + w * 0.78, ry, w * 0.22, rh * 0.5], { size: 36, bold: true, color: p.ink, align: 'right' });
  });
}

/** Certificate border: outer and inner frames plus corner ornaments. */
function certFrame(p: Page) {
  p.shape('rect', [0.03, 0.04, 0.94, 0.92], 'transparent', { stroke: p.c.accent1, sw: 10, name: 'Decor border' });
  p.shape('rect', [0.05, 0.075, 0.9, 0.85], 'transparent', { stroke: p.c.accent2, sw: 3, name: 'Decor border' });
  for (const [x, y] of [[0.035, 0.05], [0.925, 0.05], [0.035, 0.87], [0.925, 0.87]]) p.shape('diamond', [x, y, 0.04, 0.04], p.c.accent1, { square: true, name: 'Decor corner' });
}

function certificate(ctx: Ctx, title: string, line: string, detail: string) {
  const p = new Page(ctx, 'content');
  certFrame(p);
  p.text('Kicker', 'CERTIFICATE', [0.15, 0.13, 0.7, 0.07], { size: 50, bold: true, ls: 14, color: p.accent, align: 'center' });
  p.title(title, [0.15, 0.2, 0.7, 0.1], { size: 70, align: 'center', valign: 'middle' });
  p.text('Presented', line, [0.15, 0.33, 0.7, 0.05], { size: 30, align: 'center', italic: true });
  p.text('Recipient', 'Recipient Name', [0.15, 0.39, 0.7, 0.13], { size: 120, font: 'Caveat', color: p.ink, align: 'center', valign: 'middle' });
  p.line(0.25, 0.53, 0.5, p.c.accent1, 2);
  p.text('Detail', detail, [0.2, 0.56, 0.6, 0.1], { size: 30, align: 'center' });
  badge(p, '★', [0.455, 0.69, 0.09, 0.09], p.c.accent1, '#ffffff', 'star5');
  [0.12, 0.6].forEach((x, i) => {
    p.line(x + 0.02, 0.8, 0.24, p.ink, 2);
    p.text('Signature', i ? 'Date' : 'Signature', [x, 0.81, 0.28, 0.05], { size: 26, align: 'center' });
  });
  return p;
}

function resumeModern(ctx: Ctx) {
  const p = new Page(ctx, { kind: 'solid', color: '#ffffff' });
  const side = ctx.s.theme.colors.accent1;
  p.shape('rect', [0, 0, 0.34, 1], side, { name: 'Decor sidebar' });
  p.frame([0.07, 0.04, 0.2, 0.2], 'ellipse', { square: true, name: 'Your photo' });
  const white = '#ffffff';
  p.text('Section', 'CONTACT', [0.05, 0.22, 0.26, 0.03], { size: 26, bold: true, ls: 4, color: white });
  p.text('Contact', '📞 555 123 4567\n✉️ you@email.com\n📍 Your City\n🔗 yoursite.com', [0.05, 0.255, 0.26, 0.12], { size: 22, color: white, lh: 1.6 });
  p.text('Section', 'SKILLS', [0.05, 0.4, 0.26, 0.03], { size: 26, bold: true, ls: 4, color: white });
  p.text('Skills', bullets(['Project planning', 'Communication', 'Data analysis', 'Team leadership', 'Spanish (fluent)']), [0.05, 0.435, 0.26, 0.17], { size: 22, color: white, html: true });
  p.text('Section', 'EDUCATION', [0.05, 0.63, 0.26, 0.03], { size: 26, bold: true, ls: 4, color: white });
  p.text('Education', 'B.A. Business\nState University · 2020', [0.05, 0.665, 0.26, 0.07], { size: 22, color: white });
  p.text('Name', 'Your Name', [0.39, 0.05, 0.55, 0.07], { size: 80, font: 'heading', bold: true, color: '#111827' });
  p.text('Role', 'Marketing Coordinator', [0.39, 0.12, 0.55, 0.035], { size: 34, color: side, bold: true });
  const block = (title: string, y: number, h: number, html: string) => {
    p.text('Section', title, [0.39, y, 0.55, 0.03], { size: 28, bold: true, ls: 3, color: '#111827' });
    p.shape('rect', [0.39, y + 0.033, 0.55, 0.002], side, { name: 'Decor rule' });
    p.text('Body', html, [0.39, y + 0.045, 0.55, h], { size: 22, color: '#374151', html: true });
  };
  block('PROFILE', 0.19, 0.08, '<p>Friendly, organised marketer with 4 years of experience running campaigns that grow audiences and sales.</p>');
  block('EXPERIENCE', 0.33, 0.36, '<p><strong>Marketing Coordinator · Company Name</strong></p><p>2022 – now</p><ul><li><p>Planned 20+ campaigns a year</p></li><li><p>Grew newsletter readers by 60%</p></li></ul><p><strong>Marketing Assistant · Company Name</strong></p><p>2020 – 2022</p><ul><li><p>Managed social media calendars</p></li><li><p>Wrote weekly blog posts</p></li></ul>');
  block('AWARDS', 0.75, 0.1, '<p>Employee of the Year · 2024</p>');
  return p;
}

function resumeClassic(ctx: Ctx) {
  const p = new Page(ctx, { kind: 'solid', color: '#ffffff' });
  const accent = ctx.s.theme.colors.accent1;
  p.text('Name', 'YOUR NAME', [0.08, 0.05, 0.84, 0.06], { size: 80, font: 'heading', bold: true, color: '#111827', align: 'center', ls: 6 });
  p.text('Contact', 'you@email.com  ·  555 123 4567  ·  Your City  ·  yoursite.com', [0.08, 0.115, 0.84, 0.03], { size: 22, color: '#4b5563', align: 'center' });
  p.shape('rect', [0.08, 0.155, 0.84, 0.003], accent, { name: 'Decor rule' });
  const sections: [string, string, number][] = [
    ['SUMMARY', '<p>Detail-oriented teacher with 6 years of classroom experience and a love of hands-on learning.</p>', 0.07],
    ['EXPERIENCE', '<p><strong>Grade 5 Teacher</strong> · School Name · 2021 – now</p><ul><li><p>Designed a project-based science unit used school-wide</p></li><li><p>Raised reading scores by 18%</p></li></ul><p><strong>Assistant Teacher</strong> · School Name · 2019 – 2021</p><ul><li><p>Led small-group maths support</p></li></ul>', 0.25],
    ['EDUCATION', '<p><strong>B.Ed. Elementary Education</strong> · University Name · 2019</p>', 0.05],
    ['SKILLS', '<p>Lesson planning · Classroom management · Google Workspace · Parent communication</p>', 0.06],
  ];
  let y = 0.18;
  for (const [title, html, h] of sections) {
    p.text('Section', title, [0.08, y, 0.84, 0.03], { size: 28, bold: true, ls: 4, color: accent });
    p.text('Body', html, [0.08, y + 0.04, 0.84, h], { size: 23, color: '#1f2937', html: true });
    y += h + 0.07;
  }
  return p;
}

export const PRINT: DesignTemplate[] = [
  {
    id: 'event-flyer', name: 'Event Flyer', group: 'Print', format: 'flyer', styles: ['sunset', 'teal'],
    description: 'A4 flyer with photo, event title, date, time and place.', tags: 'event party community fair',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.frame([0, 0, 1, 0.42], 'rect');
      p.shape('rect', [0, 0.4, 1, 0.012], p.c.accent1, { name: 'Decor band' });
      p.text('Kicker', 'COMMUNITY EVENT', [0.08, 0.45, 0.84, 0.03], { size: 40, bold: true, ls: 8, color: p.accent });
      p.title('Spring Street Fair', [0.08, 0.49, 0.84, 0.14], { size: 150 });
      p.text('Detail', 'Live music, local food, crafts and games for the whole family.', [0.08, 0.63, 0.84, 0.07], { size: 40 });
      infoRows(p, [['📅', 'Saturday, May 10'], ['🕙', '10 AM – 6 PM'], ['📍', 'Main Street Park']], [0.08, 0.72, 0.6, 0.15], { size: 44, color: p.ink });
      p.button('Free entry', [0.66, 0.76, 0.26, 0.06]);
      footerNote(p, 'yourtown.org/fair');
      return [p];
    },
  },
  {
    id: 'sale-flyer', name: 'Sale Flyer', group: 'Print', format: 'flyer', styles: ['magenta', 'crayon'],
    description: 'Big discount badge, featured deals and store address.', tags: 'sale store discount retail',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p);
      p.title('Summer Sale', [0.08, 0.06, 0.84, 0.13], { size: 170, align: 'center', valign: 'middle' });
      badge(p, 'UP TO\n70%\nOFF', [0.3, 0.2, 0.4, 0.4], p.c.accent1);
      p.card([0.08, 0.52, 0.84, 0.32]);
      priceList(p, 'Top deals', [['Sandals', '$19'], ['Sun hats', '$12'], ['Beach towels', '$9'], ['Sunglasses', '$15']], [0.14, 0.545, 0.72, 0.27]);
      p.els.filter((e) => e.type === 'text' && (e.name === 'Item' || e.name === 'Price')).forEach((e) => e.type === 'text' && (e.style.color = p.ctx.s.cardText));
      p.text('Store', 'June 1 – 15 · 45 Market Road · Open 9–9', [0.08, 0.87, 0.84, 0.04], { size: 36, bold: true, align: 'center', color: p.ink });
      return [p];
    },
  },
  {
    id: 'concert-poster', name: 'Concert Poster', group: 'Print', format: 'poster', styles: ['tech', 'magenta'],
    description: 'Stacked headline, line-up, date, venue and tickets.', tags: 'music festival gig band concert',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.shape('ellipse', [0.1, 0.08, 0.8, 0.8], p.c.accent1, { square: true, fillOpacity: 0.22, name: 'Decor sun' });
      p.text('Kicker', 'ONE NIGHT ONLY', [0.08, 0.06, 0.84, 0.04], { size: 50, bold: true, ls: 12, color: p.accent, align: 'center' });
      p.title('CITY\nLIGHTS\nFESTIVAL', [0.06, 0.12, 0.88, 0.4], { size: 300, align: 'center', valign: 'middle', lh: 0.95 });
      p.text('Lineup', 'The Midnight Owls · Neon Harbor · Lila Moon · DJ Sparks', [0.1, 0.57, 0.8, 0.1], { size: 60, bold: true, color: p.ink, align: 'center' });
      p.line(0.3, 0.7, 0.4, p.c.accent1, 4);
      infoRows(p, [['📅', 'Friday, July 18 · Doors 7 PM'], ['📍', 'Riverside Arena']], [0.1, 0.73, 0.8, 0.1], { size: 54, align: 'center', color: p.sub });
      p.button('Tickets at citylights.live', [0.2, 0.86, 0.6, 0.06]);
      return [p];
    },
  },
  {
    id: 'business-card', name: 'Business Card', group: 'Print', format: 'bizcard', styles: ['mono', 'forest'],
    description: 'Front with your logo, back with name, role and contacts.', tags: 'card contact brand small business',
    build: (ctx) => {
      const front = new Page(ctx, 'cover');
      front.shape('ellipse', [0.4, 0.18, 0.2, 0.2], front.c.accent1, { square: true, text: 'B', textOpts: { size: 120, font: 'heading' }, name: 'Logo' });
      front.title('BRIGHT & CO.', [0.1, 0.6, 0.8, 0.14], { size: 90, align: 'center', valign: 'middle', ls: 6 });
      front.text('Tagline', 'Design studio', [0.1, 0.75, 0.8, 0.09], { size: 44, align: 'center' });
      const back = new Page(ctx, { kind: 'solid', color: '#ffffff' });
      back.shape('rect', [0, 0, 0.03, 1], back.c.accent1, { name: 'Decor bar' });
      back.text('Name', 'Your Name', [0.1, 0.16, 0.8, 0.16], { size: 100, font: 'heading', bold: true, color: '#111827' });
      back.text('Role', 'Creative Director', [0.1, 0.33, 0.8, 0.09], { size: 50, color: back.accent, bold: true });
      back.text('Contact', '📞 555 123 4567\n✉️ you@brightco.com\n🌐 brightco.com', [0.1, 0.5, 0.8, 0.36], { size: 44, color: '#374151', lh: 1.5 });
      return [front, back];
    },
  },
  {
    id: 'cert-achievement', name: 'Certificate of Achievement', group: 'Print', format: 'certificate', styles: ['storybook', 'corporate'],
    description: 'Formal certificate with border, name line, seal and signatures.', tags: 'award school student diploma',
    build: (ctx) => [certificate(ctx, 'of Achievement', 'This certificate is proudly presented to', 'For outstanding effort and excellent results this school year.')],
  },
  {
    id: 'cert-completion', name: 'Certificate of Completion', group: 'Print', format: 'certificate', styles: ['sage', 'campus'],
    description: 'Course completion certificate with date and signature.', tags: 'course training workshop completion',
    build: (ctx) => [certificate(ctx, 'of Completion', 'This is to certify that', 'has successfully completed the Introduction to Design course (12 hours).')],
  },
  {
    id: 'party-invitation', name: 'Party Invitation', group: 'Print', format: 'invitation', styles: ['pastel', 'rainbow'],
    description: '5×7 invitation with the occasion, details and RSVP.', tags: 'birthday party wedding shower invite',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      blobs(p, p.c.accent3, p.c.accent1);
      p.text('Kicker', "YOU'RE INVITED", [0.1, 0.1, 0.8, 0.04], { size: 44, bold: true, ls: 8, color: p.accent, align: 'center' });
      p.text('Title', 'A Celebration\nfor Alex', [0.08, 0.16, 0.84, 0.26], { size: 140, font: 'Caveat', bold: true, color: p.ink, align: 'center', valign: 'middle', lh: 1 });
      p.text('Detail', 'Join us for cake, games and good company', [0.12, 0.44, 0.76, 0.08], { size: 42, align: 'center' });
      p.line(0.35, 0.55, 0.3, p.c.accent1, 3);
      infoRows(p, [['📅', 'Sunday, June 8'], ['🕑', '2 – 5 PM'], ['📍', '12 Garden Lane']], [0.12, 0.58, 0.76, 0.18], { size: 46, align: 'center', color: p.ink });
      p.text('RSVP', 'RSVP to Sam · 555 123 4567', [0.1, 0.84, 0.8, 0.05], { size: 34, align: 'center', italic: true });
      return [p];
    },
  },
  {
    id: 'postcard', name: 'Travel Postcard', group: 'Print', format: 'postcard', styles: ['ocean', 'coral'],
    description: 'Photo front and a classic writing back with stamp box.', tags: 'travel greeting mail card',
    build: (ctx) => {
      const front = new Page(ctx, 'cover');
      front.frame([0, 0, 1, 1], 'rect');
      front.shape('roundRect', [0.06, 0.66, 0.6, 0.26], '#ffffff', { fillOpacity: 0.85, name: 'Label' });
      front.text('Greeting', 'Greetings from', [0.09, 0.68, 0.55, 0.07], { size: 44, color: '#374151', italic: true });
      front.text('Place', 'Sunny Bay', [0.09, 0.75, 0.55, 0.14], { size: 130, font: 'heading', bold: true, color: '#111827' });
      const back = new Page(ctx, { kind: 'solid', color: '#fffdf7' });
      back.shape('rect', [0.495, 0.08, 0.003, 0.84], '#d1d5db', { name: 'Decor divider' });
      back.text('Message', 'Dear friend,\nThe weather is perfect and the food is even better. Wish you were here!', [0.06, 0.1, 0.4, 0.6], { size: 44, font: 'Caveat', color: '#1f2937', lh: 1.4 });
      back.shape('rect', [0.82, 0.08, 0.12, 0.17], 'transparent', { stroke: '#9ca3af', sw: 3, text: 'STAMP', textOpts: { color: '#9ca3af', size: 24 }, name: 'Stamp box' });
      [0.45, 0.58, 0.71].forEach((y) => back.line(0.55, y, 0.39, '#9ca3af', 2));
      return [front, back];
    },
  },
  {
    id: 'restaurant-menu', name: 'Restaurant Menu', group: 'Print', format: 'menu', styles: ['forest', 'storybook'],
    description: 'Starters, mains and desserts with prices.', tags: 'food cafe menu restaurant bistro',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.text('Kicker', 'EST. 2018', [0.1, 0.05, 0.8, 0.025], { size: 28, ls: 10, color: p.accent, align: 'center', bold: true });
      p.title('The Olive Table', [0.1, 0.08, 0.8, 0.07], { size: 110, align: 'center', valign: 'middle' });
      p.line(0.38, 0.165, 0.24, p.c.accent1, 3);
      priceList(p, 'Starters', [['Garden soup', '$7', 'Seasonal vegetables, fresh herbs'], ['Bruschetta', '$9', 'Tomato, basil, olive oil'], ['Crispy calamari', '$11', 'Lemon aioli']], [0.1, 0.19, 0.8, 0.22]);
      priceList(p, 'Mains', [['Herb roast chicken', '$19', 'Potatoes, greens'], ['Mushroom risotto', '$17', 'Parmesan, thyme'], ['Grilled salmon', '$23', 'Rice, lemon butter']], [0.1, 0.44, 0.8, 0.22]);
      priceList(p, 'Desserts', [['Olive oil cake', '$8', 'Orange glaze'], ['Chocolate mousse', '$8', 'Sea salt']], [0.1, 0.69, 0.8, 0.16]);
      footerNote(p, 'Open Tue–Sun · 555 123 4567');
      return [p];
    },
  },
  {
    id: 'resume-modern', name: 'Modern Resume', group: 'Print', format: 'resume', styles: ['ocean', 'coral'],
    description: 'Colour sidebar with photo, contact and skills.', tags: 'cv job career resume',
    build: (ctx) => [resumeModern(ctx)],
  },
  {
    id: 'resume-classic', name: 'Classic Resume', group: 'Print', format: 'resume', styles: ['corporate', 'mono'],
    description: 'One clean column that every recruiter can scan.', tags: 'cv job teacher simple ats',
    build: (ctx) => [resumeClassic(ctx)],
  },
  {
    id: 'trifold-brochure', name: 'Tri-fold Brochure', group: 'Print', format: 'brochure', styles: ['teal', 'sage'],
    description: 'Outside and inside spreads, three panels each.', tags: 'leaflet pamphlet clinic services',
    build: (ctx) => {
      const out = new Page(ctx, 'content');
      const inn = new Page(ctx, 'content');
      const col = (i: number): [number, number] => [i / 3 + 0.03, 1 / 3 - 0.06];
      // Outside: inside flap · back · front cover
      let [x, w] = col(0);
      out.title('Why choose us', [x, 0.08, w, 0.1], { size: 70 });
      out.text('Body', bullets(['Friendly, expert team', 'Same-week appointments', 'Fair, simple prices']), [x, 0.22, w, 0.4], { size: 34, html: true });
      out.frame([x, 0.66, w, 0.26], 'roundRect');
      [x, w] = col(1);
      out.title('Contact', [x, 0.08, w, 0.1], { size: 70 });
      infoRows(out, [['📞', '555 123 4567'], ['✉️', 'hello@clinic.com'], ['📍', '8 Oak Avenue']], [x, 0.22, w, 0.3], { size: 34 });
      out.frame([x + w * 0.25, 0.62, w * 0.5, w * 0.5], 'ellipse', { square: true, name: 'Map or logo' });
      [x, w] = col(2);
      out.shape('rect', [2 / 3, 0, 1 / 3, 1], out.c.accent1, { name: 'Decor panel' });
      out.frame([x, 0.08, w, 0.42], 'roundRect');
      out.text('Title', 'Oak Family Clinic', [x, 0.56, w, 0.16], { size: 90, font: 'heading', bold: true, color: '#ffffff' });
      out.text('Tagline', 'Caring for your whole family', [x, 0.74, w, 0.1], { size: 40, color: '#ffffff' });
      // Inside: three service panels
      ['General check-ups', 'Children’s health', 'Vaccinations'].forEach((t, i) => {
        const [ix, iw] = col(i);
        inn.frame([ix, 0.08, iw, 0.3], 'roundRect');
        inn.title(t, [ix, 0.42, iw, 0.1], { size: 60 });
        accentBar(inn, ix, 0.53);
        inn.text('Body', 'Describe this service in two or three short sentences. Say who it is for and what to expect at the visit.', [ix, 0.56, iw, 0.3], { size: 32 });
      });
      return [out, inn];
    },
  },
];
