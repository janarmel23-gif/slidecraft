import { Page, bullets, highlightCode, type Ctx } from './builder';
import { accentBar, footerNote } from './kit';
import type { DesignTemplate } from './types';

const WHITE = { kind: 'solid' as const, color: '#ffffff' };

/** A document page: white paper, coloured header strip, page number. */
function docPage(ctx: Ctx, n: number, total: number) {
  const p = new Page(ctx, WHITE);
  p.shape('rect', [0, 0, 1, 0.012], ctx.s.theme.colors.accent1, { name: 'Decor header' });
  if (total > 1) p.text('Page number', `${n} / ${total}`, [0.08, 0.955, 0.84, 0.025], { size: 20, color: '#6b7280', align: 'right' });
  return p;
}
/** Heading + body block; returns the next y. */
function section(p: Page, heading: string, html: string, y: number, h: number) {
  p.text('Heading', heading, [0.08, y, 0.84, 0.035], { size: 36, font: 'heading', bold: true, color: '#111827' });
  p.text('Body', html, [0.08, y + 0.04, 0.84, h], { size: 23, color: '#374151', html: true, lh: 1.45 });
  return y + 0.05 + h;
}
const P = (t: string) => `<p>${t}</p>`;

/** A code window: title bar with three dots and highlighted code. */
function codeWindow(p: Page, code: string, [x, y, w, h]: [number, number, number, number], file = 'main.js', size = 30) {
  const { W, H, k } = p.ctx;
  // Title-bar measurements in pixels (scaled), converted to page fractions, so the window
  // looks the same on wide cards and tall A4 pages.
  const fx = (px: number) => (px * k) / W;
  const fy = (px: number) => (px * k) / H;
  const bar = fy(64);
  p.shape('roundRect', [x, y, w, h], '#1e1e2e', { shadow: true, name: 'Code window' });
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => p.shape('ellipse', [x + fx(24 + i * 30), y + fy(24), fx(16), 0], c, { square: true, name: 'Decor dot' }));
  p.text('File name', file, [x + fx(120), y + fy(14), w - fx(240), fy(36)], { size: 22, color: '#9ca3af', align: 'center', font: 'mono', valign: 'middle' });
  p.text('Code', highlightCode(code, true), [x + fx(32), y + bar, w - fx(64), h - bar - fy(16)], { size, font: 'mono', html: true, lh: 1.45, color: '#e5e7eb' });
}

export const DOCS: DesignTemplate[] = [
  // ------------------------------------------------------------ Docs
  {
    id: 'project-proposal', name: 'Project Proposal', group: 'Doc', format: 'doc-a4', styles: ['corporate', 'teal'],
    description: 'Two pages: summary, goals, scope, timeline table and budget.', tags: 'proposal plan business project',
    build: (ctx) => {
      const a = docPage(ctx, 1, 2);
      a.text('Kicker', 'PROJECT PROPOSAL', [0.08, 0.05, 0.84, 0.025], { size: 24, bold: true, ls: 6, color: a.accent });
      a.text('Title', 'New Customer Portal', [0.08, 0.08, 0.84, 0.06], { size: 70, font: 'heading', bold: true, color: '#111827' });
      a.text('Meta', 'Prepared by Your Name · June 2026', [0.08, 0.145, 0.84, 0.025], { size: 22, color: '#6b7280' });
      let y = section(a, 'Summary', P('We propose a simple online portal where customers can track orders, pay invoices and ask for help in one place. It will cut support calls and make customers happier.'), 0.2, 0.08);
      y = section(a, 'Goals', bullets(['Halve "where is my order?" calls', 'Let customers pay online in two clicks', 'Launch before the holiday season']), y + 0.01, 0.1);
      y = section(a, 'Scope', P('<strong>In scope:</strong> order tracking, invoices, help requests, mobile-friendly design.') + P('<strong>Out of scope:</strong> a native mobile app, loyalty programme.'), y + 0.01, 0.1);
      section(a, 'Why now', P('Our support team spends 40% of its time on order updates. Customers now expect self-service.'), y + 0.01, 0.07);
      const b = docPage(ctx, 2, 2);
      b.text('Heading', 'Timeline', [0.08, 0.05, 0.84, 0.035], { size: 36, font: 'heading', bold: true, color: '#111827' });
      b.table([0.08, 0.1, 0.84, 0.2], [['Phase', 'What happens', 'When'], ['Discover', 'Interviews and requirements', 'July'], ['Design', 'Prototype and testing', 'August'], ['Build', 'Development and QA', 'Sep – Oct'], ['Launch', 'Rollout and training', 'November']], { size: 22, colWidths: [0.22, 0.53, 0.25] });
      b.text('Heading', 'Budget', [0.08, 0.34, 0.84, 0.035], { size: 36, font: 'heading', bold: true, color: '#111827' });
      b.table([0.08, 0.39, 0.84, 0.16], [['Item', 'Cost'], ['Design', '$8,000'], ['Development', '$22,000'], ['Training & launch', '$3,000'], ['Total', '$33,000']], { size: 22, colWidths: [0.7, 0.3] });
      section(b, 'Next steps', bullets(['Approve budget by June 30', 'Kick-off meeting in the first week of July']), 0.6, 0.08);
      b.text('Sign', 'Approved by: ______________________    Date: ____________', [0.08, 0.82, 0.84, 0.03], { size: 22, color: '#374151' });
      return [a, b];
    },
  },
  {
    id: 'meeting-notes', name: 'Meeting Notes', group: 'Doc', format: 'doc-letter', styles: ['mono', 'sage'],
    description: 'Attendees, agenda, decisions and an action-item table.', tags: 'minutes notes meeting team agenda',
    build: (ctx) => {
      const p = docPage(ctx, 1, 1);
      p.text('Title', 'Weekly Team Meeting', [0.08, 0.05, 0.84, 0.05], { size: 64, font: 'heading', bold: true, color: '#111827' });
      p.table([0.08, 0.115, 0.84, 0.08], [['Date', 'Time', 'Location'], ['June 12, 2026', '10:00 – 10:45', 'Room 2 / video call']], { size: 20, banded: false });
      let y = section(p, 'Attendees', P('Alex (chair), Sam, Priya, Jordan, Lee'), 0.22, 0.03);
      y = section(p, 'Agenda', bullets(['Last week’s results', 'Website launch plan', 'Hiring update']), y + 0.01, 0.09);
      y = section(p, 'Decisions', bullets(['Launch moves to June 30', 'Two interviews next week']), y + 0.01, 0.06);
      p.text('Heading', 'Action items', [0.08, y + 0.01, 0.84, 0.035], { size: 36, font: 'heading', bold: true, color: '#111827' });
      p.table([0.08, y + 0.055, 0.84, 0.17], [['Task', 'Owner', 'Due', 'Done'], ['Final website copy', 'Priya', 'Jun 18', '☐'], ['Book launch photos', 'Sam', 'Jun 20', '☐'], ['Send interview invites', 'Jordan', 'Jun 14', '☐']], { size: 20, colWidths: [0.46, 0.2, 0.2, 0.14] });
      return [p];
    },
  },
  {
    id: 'business-report', name: 'Business Report', group: 'Doc', format: 'doc-a4', styles: ['ocean', 'corporate'],
    description: 'Cover page plus a findings page with a chart and key numbers.', tags: 'report annual quarterly results analysis',
    build: (ctx) => {
      const cover = new Page(ctx, 'cover');
      cover.frame([0, 0, 1, 0.5], 'rect');
      cover.text('Kicker', 'QUARTERLY REPORT', [0.08, 0.56, 0.84, 0.03], { size: 34, bold: true, ls: 8, color: cover.accent });
      cover.title('Q2 2026 Results', [0.08, 0.6, 0.84, 0.1], { size: 120 });
      cover.text('Meta', 'Company Name · Prepared for the board', [0.08, 0.72, 0.84, 0.04], { size: 34 });
      const b = docPage(ctx, 2, 2);
      b.text('Title', 'Key findings', [0.08, 0.05, 0.84, 0.05], { size: 60, font: 'heading', bold: true, color: '#111827' });
      [['$1.2M', 'Revenue'], ['+18%', 'Growth'], ['94%', 'Retention']].forEach(([v, l], i) => {
        b.card([0.08 + i * 0.285, 0.12, 0.27, 0.11], '#f4f4f5', { shadow: false });
        b.text('Value', v, [0.08 + i * 0.285, 0.13, 0.27, 0.055], { size: 60, font: 'heading', bold: true, color: b.accent, align: 'center' });
        b.text('Label', l, [0.08 + i * 0.285, 0.185, 0.27, 0.03], { size: 24, color: '#374151', align: 'center' });
      });
      b.chart([0.08, 0.26, 0.84, 0.28], 'column', ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'], [{ name: 'Revenue ($k)', values: [160, 172, 181, 195, 210, 228] }], 'Monthly revenue');
      section(b, 'What drove growth', bullets(['New online store brought 30% of sales', 'Repeat customers spent more per order', 'Lower delivery costs after switching carriers']), 0.57, 0.12);
      section(b, 'Next quarter', P('Expand to two new cities and launch the loyalty programme.'), 0.74, 0.06);
      return [cover, b];
    },
  },
  {
    id: 'lesson-plan', name: 'Lesson Plan', group: 'Doc', format: 'doc-a4', styles: ['classroom', 'notebook'],
    description: 'Objectives, materials, timed activities and assessment.', tags: 'teacher lesson plan class school',
    build: (ctx) => {
      const p = docPage(ctx, 1, 1);
      p.text('Title', 'Lesson Plan: The Water Cycle', [0.08, 0.05, 0.84, 0.05], { size: 60, font: 'heading', bold: true, color: '#111827' });
      p.table([0.08, 0.11, 0.84, 0.07], [['Subject', 'Grade', 'Duration'], ['Science', 'Grade 4', '45 minutes']], { size: 20, banded: false });
      let y = section(p, 'Learning objectives', bullets(['Name the four stages of the water cycle', 'Explain how the sun drives the cycle']), 0.21, 0.06);
      y = section(p, 'Materials', P('Clear cup, cling film, warm water, ice cubes, worksheet'), y + 0.01, 0.03);
      p.text('Heading', 'Activities', [0.08, y + 0.01, 0.84, 0.035], { size: 36, font: 'heading', bold: true, color: '#111827' });
      p.table([0.08, y + 0.055, 0.84, 0.22], [['Time', 'Activity', 'Notes'], ['5 min', 'Warm-up question: where does rain come from?', 'Pairs share'], ['15 min', 'Mini-lesson with diagram', 'Key words'], ['15 min', 'Cup experiment', 'Groups of 4'], ['10 min', 'Exit ticket', 'Collect']], { size: 20, colWidths: [0.14, 0.58, 0.28] });
      section(p, 'Assessment', P('Exit ticket: draw and label the cycle. Check for all four stages.'), y + 0.3, 0.05);
      return [p];
    },
  },
  {
    id: 'letterhead', name: 'Letterhead Letter', group: 'Doc', format: 'doc-letter', styles: ['forest', 'corporate'],
    description: 'Branded letter with logo, address block and signature.', tags: 'letter formal business cover letter',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      const a = ctx.s.theme.colors.accent1;
      p.shape('ellipse', [0.08, 0.045, 0.07, 0.07], a, { square: true, text: 'G', textOpts: { size: 60, font: 'heading' }, name: 'Logo' });
      p.text('Company', 'Greenleaf Studio', [0.17, 0.05, 0.5, 0.035], { size: 40, font: 'heading', bold: true, color: '#111827' });
      p.text('Address', '22 Elm Street, Your City · hello@greenleaf.com · 555 123 4567', [0.17, 0.088, 0.75, 0.02], { size: 18, color: '#6b7280' });
      p.shape('rect', [0.08, 0.13, 0.84, 0.002], a, { name: 'Decor rule' });
      p.text('Date', 'June 12, 2026', [0.08, 0.16, 0.84, 0.02], { size: 22, color: '#374151' });
      p.text('To', 'Ms. Jordan Lee\nCompany Name\n10 Market Road\nYour City', [0.08, 0.2, 0.5, 0.08], { size: 22, color: '#374151' });
      p.text('Letter', P('Dear Ms. Lee,') + P('Thank you for meeting with us last week. We were excited to hear about your plans for the new community garden, and we would love to help bring it to life.') + P('Enclosed is a short proposal with three design ideas, a timeline and an estimate. Each idea can be adjusted to fit your budget and the space.') + P('Please let me know a good time to talk next week.') + P('Kind regards,'), [0.08, 0.31, 0.84, 0.4], { size: 23, color: '#1f2937', html: true, lh: 1.6 });
      p.text('Signature', 'Your Name', [0.08, 0.72, 0.5, 0.04], { size: 60, font: 'Caveat', color: '#1f2937' });
      p.text('Title', 'Your Name · Founder', [0.08, 0.765, 0.5, 0.02], { size: 22, color: '#374151' });
      return [p];
    },
  },
  {
    id: 'newsletter-doc', name: 'Newsletter', group: 'Doc', format: 'doc-a4', styles: ['crayon', 'sunset'],
    description: 'Masthead, lead story with photo and two short columns.', tags: 'newsletter school club bulletin',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.shape('rect', [0, 0, 1, 0.12], ctx.s.theme.colors.accent1, { name: 'Decor masthead' });
      p.text('Masthead', 'The Monthly Bulletin', [0.08, 0.025, 0.84, 0.06], { size: 80, font: 'heading', bold: true, color: '#ffffff' });
      p.text('Issue', 'Issue 7 · June 2026', [0.08, 0.085, 0.84, 0.025], { size: 22, color: '#ffffff' });
      p.frame([0.08, 0.15, 0.84, 0.25], 'roundRect');
      p.text('Headline', 'Our garden project is blooming', [0.08, 0.42, 0.84, 0.045], { size: 50, font: 'heading', bold: true, color: '#111827' });
      p.text('Lead', 'Thanks to 40 volunteers, the new garden now has six raised beds, a rain barrel and a reading bench. Come and see it any weekday after school.', [0.08, 0.47, 0.84, 0.07], { size: 24, color: '#374151' });
      [['Dates to remember', bullets(['June 14: Sports day', 'June 21: Art show', 'June 28: Last day'])], ['Shout-outs', P('Congratulations to the chess club on winning the city cup, and to everyone who joined the reading challenge!')]].forEach(([h, html], i) => {
        const x = 0.08 + i * 0.44;
        p.text('Heading', h, [x, 0.57, 0.4, 0.035], { size: 34, font: 'heading', bold: true, color: ctx.s.theme.colors.accent1 });
        p.text('Body', html, [x, 0.615, 0.4, 0.2], { size: 23, color: '#374151', html: true });
      });
      footerNote(p, 'Questions? hello@yourschool.org').style.color = '#6b7280';
      return [p];
    },
  },
  // ------------------------------------------------------------ Sheets
  {
    id: 'monthly-budget', name: 'Monthly Budget', group: 'Sheet', format: 'sheet', styles: ['sage', 'ocean'],
    description: 'Income and expenses table with a spending pie chart.', tags: 'budget money finance spreadsheet expenses',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.text('Title', 'Monthly Budget · June', [0.05, 0.05, 0.6, 0.07], { size: 64, font: 'heading', bold: true, color: '#111827' });
      p.table([0.05, 0.15, 0.5, 0.62], [['Category', 'Planned', 'Actual', 'Difference'], ['Rent', '$1,200', '$1,200', '$0'], ['Groceries', '$400', '$435', '-$35'], ['Transport', '$150', '$120', '+$30'], ['Utilities', '$180', '$172', '+$8'], ['Fun', '$200', '$240', '-$40'], ['Savings', '$500', '$500', '$0'], ['Total', '$2,630', '$2,667', '-$37']], { size: 22 });
      p.chart([0.6, 0.15, 0.35, 0.62], 'doughnut', ['Rent', 'Groceries', 'Transport', 'Utilities', 'Fun', 'Savings'], [{ name: 'Actual', values: [1200, 435, 120, 172, 240, 500] }], 'Where the money went');
      p.text('Note', 'Tip: double-click a cell to type; edit chart numbers with the chart editor.', [0.05, 0.82, 0.9, 0.04], { size: 20, color: '#6b7280' });
      return [p];
    },
  },
  {
    id: 'weekly-planner', name: 'Weekly Planner', group: 'Sheet', format: 'sheet', styles: ['pastel', 'notebook'],
    description: 'Monday-to-Sunday grid for classes, tasks or meals.', tags: 'planner schedule timetable week calendar',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.text('Title', 'Weekly Planner', [0.05, 0.05, 0.6, 0.07], { size: 64, font: 'heading', bold: true, color: '#111827' });
      const days = ['Time', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const rows = ['8:00', '10:00', '12:00', '14:00', '16:00', '18:00'].map((t) => [t, '', '', '', '', '', '', '']);
      rows[0][1] = 'Team stand-up';
      rows[2][3] = 'Lunch with Sam';
      rows[4][5] = 'Gym';
      p.table([0.05, 0.15, 0.9, 0.7], [days, ...rows], { size: 22, colWidths: [0.09, ...Array(7).fill(0.13)] });
      return [p];
    },
  },
  {
    id: 'grade-book', name: 'Grade Book', group: 'Sheet', format: 'sheet', styles: ['campus', 'classroom'],
    description: 'Student scores by assignment with averages and a chart.', tags: 'grades marks teacher students scores',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.text('Title', 'Grade Book · Class 4B', [0.05, 0.05, 0.6, 0.07], { size: 60, font: 'heading', bold: true, color: '#111827' });
      const names = ['Ava', 'Ben', 'Chloe', 'Dev', 'Ella', 'Finn'];
      const scores = [[88, 92, 79], [75, 81, 85], [95, 89, 93], [68, 74, 80], [82, 90, 88], [91, 85, 87]];
      p.table([0.05, 0.15, 0.55, 0.62], [['Student', 'Quiz 1', 'Project', 'Test', 'Average'], ...names.map((n, i) => [n, ...scores[i].map(String), String(Math.round(scores[i].reduce((a, b) => a + b) / 3))])], { size: 22 });
      p.chart([0.64, 0.15, 0.31, 0.62], 'bar', names, [{ name: 'Average', values: scores.map((s) => Math.round(s.reduce((a, b) => a + b) / 3)) }], 'Class averages');
      return [p];
    },
  },
  {
    id: 'inventory', name: 'Inventory Tracker', group: 'Sheet', format: 'sheet', styles: ['mono', 'teal'],
    description: 'Items, stock levels, reorder points and status.', tags: 'stock inventory store products tracker',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.text('Title', 'Inventory', [0.05, 0.05, 0.6, 0.07], { size: 64, font: 'heading', bold: true, color: '#111827' });
      p.table([0.05, 0.15, 0.9, 0.66], [['SKU', 'Item', 'In stock', 'Reorder at', 'Supplier', 'Status'], ['A-101', 'Notebook, A5', '240', '100', 'Paper Co.', '✅ OK'], ['A-102', 'Gel pen, blue', '85', '120', 'InkWorks', '⚠️ Reorder'], ['B-201', 'Sticky notes', '310', '150', 'Paper Co.', '✅ OK'], ['B-202', 'Highlighter set', '40', '60', 'InkWorks', '⚠️ Reorder'], ['C-301', 'Desk organiser', '18', '10', 'HomeGoods', '✅ OK'], ['C-302', 'Stapler', '0', '15', 'HomeGoods', '⛔ Out']], { size: 22, colWidths: [0.1, 0.24, 0.13, 0.15, 0.18, 0.2] });
      return [p];
    },
  },
  {
    id: 'project-tracker', name: 'Project Tracker', group: 'Sheet', format: 'sheet', styles: ['corporate', 'aurora'],
    description: 'Tasks with owners, dates, progress and a week-by-week timeline.', tags: 'gantt tasks project status timeline',
    build: (ctx) => {
      const p = new Page(ctx, WHITE);
      p.text('Title', 'Project Tracker', [0.05, 0.05, 0.6, 0.07], { size: 64, font: 'heading', bold: true, color: '#111827' });
      const weeks = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'];
      const tasks: [string, string, string, number, number][] = [['Research', 'Priya', '100%', 0, 2], ['Wireframes', 'Sam', '80%', 1, 3], ['Visual design', 'Lee', '40%', 2, 4], ['Build', 'Jordan', '10%', 3, 6], ['Launch', 'Alex', '0%', 5, 6]];
      p.table([0.05, 0.15, 0.9, 0.5], [['Task', 'Owner', 'Progress', ...weeks], ...tasks.map(([t, o, pr, a, b]) => [t, o, pr, ...weeks.map((_, i) => (i >= a && i < b ? '■■■' : ''))])], { size: 22, colWidths: [0.2, 0.13, 0.13, ...Array(6).fill(0.09)] });
      p.chart([0.05, 0.68, 0.9, 0.27], 'bar', tasks.map((t) => t[0]), [{ name: 'Progress %', values: tasks.map((t) => parseInt(t[2])) }]);
      return [p];
    },
  },
  // ------------------------------------------------------------ Code
  {
    id: 'code-snippet', name: 'Code Snippet', group: 'Code', format: 'code-card', styles: ['tech', 'aurora'],
    description: 'Share a highlighted code snippet in an editor window.', tags: 'code snippet javascript share developer',
    build: (ctx) => {
      const p = new Page(ctx, 'cover');
      p.text('Title', 'Debounce in 6 lines', [0.06, 0.06, 0.88, 0.09], { size: 70, font: 'heading', bold: true, color: p.ink });
      codeWindow(p, `function debounce(fn, ms = 300) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n}`, [0.06, 0.2, 0.88, 0.66], 'debounce.js', 34);
      footerNote(p, '@yourhandle', 'right');
      return [p];
    },
  },
  {
    id: 'terminal-card', name: 'Terminal Command', group: 'Code', format: 'code-card', styles: ['mono', 'tech'],
    description: 'A terminal window showing commands and output.', tags: 'terminal shell bash command line cli',
    build: (ctx) => {
      const p = new Page(ctx, 'content');
      p.title('Start a project in 30 seconds', [0.06, 0.06, 0.88, 0.1], { size: 70 });
      p.shape('roundRect', [0.06, 0.2, 0.88, 0.66], '#0c0c0c', { shadow: true, name: 'Terminal window' });
      ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => p.shape('ellipse', [0.08 + i * 0.022, 0.235, 0.014, 0.014], c, { square: true, name: 'Decor dot' }));
      p.text('Terminal', '<p><span style="color:#4ade80">$</span> <span style="color:#f8fafc">npm create vite@latest my-app</span></p><p><span style="color:#9ca3af">✔ Select a framework › React</span></p><p><span style="color:#4ade80">$</span> <span style="color:#f8fafc">cd my-app &amp;&amp; npm install</span></p><p><span style="color:#9ca3af">added 212 packages in 9s</span></p><p><span style="color:#4ade80">$</span> <span style="color:#f8fafc">npm run dev</span></p><p><span style="color:#38bdf8">➜ Local: http://localhost:5173/</span></p>', [0.09, 0.3, 0.82, 0.52], { size: 34, font: 'mono', html: true, noFit: true, lh: 1.5 });
      return [p];
    },
  },
  {
    id: 'code-walkthrough', name: 'Code Walkthrough', group: 'Code', format: 'code-slides', styles: ['tech', 'ocean'],
    description: 'Four slides that explain code step by step.', tags: 'code review explain teach programming python',
    build: (ctx) => {
      const intro = new Page(ctx, 'cover');
      intro.text('Kicker', 'CODE WALKTHROUGH', [0.08, 0.3, 0.84, 0.06], { size: 40, bold: true, ls: 8, color: intro.accent });
      intro.title('Counting words with Python', [0.08, 0.37, 0.84, 0.2], { size: 120 });
      intro.text('Subtitle', 'Read a file, split it, count it: in 3 steps', [0.08, 0.6, 0.84, 0.08], { size: 44 });
      const steps: [string, string, string][] = [
        ['1 · Read the text', 'with open("story.txt") as f:\n    text = f.read().lower()', 'open() gives us a file; read() returns all of it as one string.'],
        ['2 · Split into words', 'words = text.split()\nprint(len(words))', 'split() cuts on spaces and new lines, so we get a list of words.'],
        ['3 · Count each word', 'from collections import Counter\n\ncounts = Counter(words)\nprint(counts.most_common(3))', 'Counter tallies the list; most_common(3) shows the top three.'],
      ];
      const pages = steps.map(([t, code, why]) => {
        const p = new Page(ctx, 'content');
        p.title(t, [0.06, 0.07, 0.88, 0.12], { size: 80 });
        accentBar(p, 0.06, 0.2);
        codeWindow(p, code, [0.06, 0.26, 0.56, 0.62], 'words.py', 36);
        p.text('Explain', why, [0.66, 0.3, 0.28, 0.5], { size: 44, valign: 'middle' });
        return p;
      });
      return [intro, ...pages];
    },
  },
  {
    id: 'api-reference', name: 'API Reference Page', group: 'Code', format: 'doc-a4', styles: ['corporate', 'tech'],
    description: 'Endpoint, parameters table, example request and response.', tags: 'api docs documentation endpoint rest developer',
    build: (ctx) => {
      const p = docPage(ctx, 1, 1);
      p.text('Kicker', 'API REFERENCE', [0.08, 0.05, 0.84, 0.025], { size: 24, bold: true, ls: 6, color: p.accent });
      p.text('Title', 'Create an order', [0.08, 0.08, 0.84, 0.05], { size: 64, font: 'heading', bold: true, color: '#111827' });
      p.shape('roundRect', [0.08, 0.15, 0.1, 0.03], '#16a34a', { text: 'POST', textOpts: { size: 22, font: 'mono' }, name: 'Method' });
      p.text('Endpoint', '/v1/orders', [0.2, 0.15, 0.7, 0.03], { size: 28, font: 'mono', color: '#111827', valign: 'middle' });
      p.text('Body', P('Creates a new order for a customer and returns the order with its id.'), [0.08, 0.2, 0.84, 0.03], { size: 23, color: '#374151', html: true });
      p.text('Heading', 'Parameters', [0.08, 0.25, 0.84, 0.03], { size: 34, font: 'heading', bold: true, color: '#111827' });
      p.table([0.08, 0.29, 0.84, 0.16], [['Name', 'Type', 'Required', 'Description'], ['customer_id', 'string', 'yes', 'Who the order is for'], ['items', 'array', 'yes', 'Products and quantities'], ['note', 'string', 'no', 'Delivery instructions']], { size: 20, colWidths: [0.22, 0.16, 0.14, 0.48] });
      p.text('Heading', 'Example request', [0.08, 0.48, 0.84, 0.03], { size: 34, font: 'heading', bold: true, color: '#111827' });
      codeWindow(p, `const order = { customer_id: "c_42", items: [{ sku: "A-101", qty: 2 }] };\nconst res = await fetch("/v1/orders", {\n  method: "POST",\n  body: JSON.stringify(order),\n});`, [0.08, 0.52, 0.84, 0.17], 'request.js', 22);
      p.text('Heading', 'Response', [0.08, 0.72, 0.84, 0.03], { size: 34, font: 'heading', bold: true, color: '#111827' });
      codeWindow(p, `{ "id": "o_981", "status": "created", "total": 24.5 }`, [0.08, 0.76, 0.84, 0.1], 'response.json', 22);
      return [p];
    },
  },
];
