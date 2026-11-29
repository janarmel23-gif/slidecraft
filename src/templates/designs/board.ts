import { Page, type Ctx } from './builder';
import type { DesignTemplate } from './types';

const NOTE = ['#fef08a', '#fbcfe8', '#bae6fd', '#bbf7d0', '#fed7aa', '#ddd6fe'];
const BOARD = { kind: 'pattern' as const, pattern: 'dots' as const, fg: '#d4d4d8', bg: '#fafafa' };

function board(ctx: Ctx, title: string, sub: string) {
  const p = new Page(ctx, BOARD);
  p.text('Title', title, [0.03, 0.03, 0.6, 0.06], { size: 90, font: 'heading', bold: true, color: '#111827' });
  p.text('Subtitle', sub, [0.03, 0.09, 0.6, 0.03], { size: 34, color: '#6b7280' });
  return p;
}
/** A column of sticky notes under a coloured header. */
function column(p: Page, title: string, notes: string[], x: number, w: number, color: string, header: string) {
  p.shape('roundRect', [x, 0.15, w, 0.8], '#ffffff', { stroke: '#e4e4e7', sw: 2, name: 'Column' });
  p.shape('roundRect', [x + 0.01, 0.165, w - 0.02, 0.06], header, { text: title, textOpts: { size: 40 }, name: 'Column header' });
  // Two notes side by side, sized to fit the column.
  const gap = 0.015;
  const size = Math.min((w - gap * 3) / 2, 0.12);
  notes.forEach((t, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const nx = x + gap + col * (size + gap);
    p.sticky(t, [nx, 0.25 + row * (size * (p.ctx.W / p.ctx.H) + 0.025), size, 0], color, (i % 3) - 1);
  });
}

export const BOARDS: DesignTemplate[] = [
  {
    id: 'brainstorm', name: 'Brainstorm', group: 'Whiteboard', format: 'whiteboard', styles: ['mono', 'pastel'],
    description: 'A central question with clusters of sticky-note ideas.', tags: 'ideas sticky notes workshop team',
    build: (ctx) => {
      const p = board(ctx, 'Brainstorm', 'Add one idea per sticky note. Group similar ideas together.');
      p.shape('ellipse', [0.4, 0.38, 0.2, 0.24], p.c.accent1, { text: 'How might we make mornings easier?', textOpts: { size: 50, font: 'heading' }, name: 'Question' });
      const spots: [number, number][] = [[0.12, 0.2], [0.24, 0.16], [0.12, 0.62], [0.26, 0.7], [0.66, 0.18], [0.79, 0.24], [0.68, 0.64], [0.82, 0.6], [0.44, 0.73], [0.45, 0.17]];
      const ideas = ['Pack bags the night before', 'Shared family calendar', 'Breakfast station', 'One-tap playlist', 'Lay out clothes', 'Earlier bedtime', 'Car-pool rota', 'Morning checklist', 'Wake-up light', 'Prep lunches on Sunday'];
      spots.forEach(([x, y], i) => p.sticky(ideas[i], [x, y, 0.085, 0], NOTE[i % NOTE.length], (i % 5) - 2));
      return [p];
    },
  },
  {
    id: 'mind-map', name: 'Mind Map', group: 'Whiteboard', format: 'whiteboard', styles: ['aurora', 'forest'],
    description: 'Central topic with six branches and sub-ideas.', tags: 'mindmap concept map study plan',
    build: (ctx) => {
      const p = board(ctx, 'Mind Map', 'Start in the middle and branch out.');
      const cx = 0.5, cy = 0.55;
      const colors = [p.c.accent1, p.c.accent2, p.c.accent3, p.c.accent4, p.c.accent1, p.c.accent2];
      const branches: [string, string[]][] = [['Goals', ['Run a 5K', 'Read 12 books']], ['People', ['Mentor', 'Study group']], ['Skills', ['Public speaking', 'Excel']], ['Health', ['Sleep 8 h', 'Cook more']], ['Money', ['Emergency fund', 'Budget app']], ['Fun', ['Learn guitar', 'Weekend trips']]];
      branches.forEach(([name, subs], i) => {
        const ang = (i / branches.length) * Math.PI * 2 - Math.PI / 2;
        const bx = cx + Math.cos(ang) * 0.24, by = cy + Math.sin(ang) * 0.3;
        p.arrow(cx, cy, bx, by, colors[i], 6);
        subs.forEach((t, j) => {
          const a2 = ang + (j ? 0.35 : -0.35);
          const sx = cx + Math.cos(a2) * 0.4, sy = cy + Math.sin(a2) * 0.4;
          p.arrow(bx, by, sx, sy, colors[i], 3);
          p.shape('roundRect', [sx - 0.06, sy - 0.03, 0.12, 0.06], '#ffffff', { stroke: colors[i], sw: 4, text: t, textOpts: { color: '#1f2937', size: 34, bold: false }, name: 'Idea' });
        });
        p.shape('roundRect', [bx - 0.065, by - 0.04, 0.13, 0.08], colors[i], { text: name, textOpts: { size: 46, font: 'heading' }, name: 'Branch' });
      });
      p.shape('ellipse', [cx - 0.09, cy - 0.1, 0.18, 0.2], '#111827', { text: 'My Year', textOpts: { size: 70, font: 'heading' }, name: 'Centre' });
      return [p];
    },
  },
  {
    id: 'kanban', name: 'Kanban Board', group: 'Whiteboard', format: 'whiteboard', styles: ['corporate', 'classroom'],
    description: 'To do, doing and done columns with task notes.', tags: 'kanban tasks agile board todo',
    build: (ctx) => {
      const p = board(ctx, 'Kanban Board', 'Move notes across as work progresses.');
      const cols: [string, string[], string][] = [
        ['To do', ['Write blog post', 'Update logo', 'Plan Q3 survey', 'Fix login bug'], NOTE[0]],
        ['Doing', ['New homepage', 'Customer interviews'], NOTE[2]],
        ['Review', ['Pricing page copy'], NOTE[5]],
        ['Done', ['Launch newsletter', 'Hire designer', 'Team offsite'], NOTE[3]],
      ];
      cols.forEach(([t, notes, color], i) => column(p, t, notes, 0.03 + i * 0.24, 0.225, color, [p.c.accent1, p.c.accent2, p.c.accent3, p.c.accent4][i]));
      return [p];
    },
  },
  {
    id: 'retrospective', name: 'Team Retrospective', group: 'Whiteboard', format: 'whiteboard', styles: ['sunset', 'teal'],
    description: 'Went well, to improve and actions, with votes.', tags: 'retro agile sprint review feedback',
    build: (ctx) => {
      const p = board(ctx, 'Sprint Retrospective', 'Add notes, then vote with dots on what matters most.');
      const cols: [string, string[], string][] = [
        ['😊 Went well', ['Shipped on time', 'Great pairing', 'Clear goals'], NOTE[3]],
        ['🤔 To improve', ['Too many meetings', 'Late feedback'], NOTE[4]],
        ['🚀 Actions', ['No-meeting Wednesdays', 'Demo every Friday'], NOTE[2]],
      ];
      cols.forEach(([t, notes, color], i) => column(p, t, notes, 0.03 + i * 0.32, 0.3, color, [p.c.accent4, p.c.accent3, p.c.accent1][i]));
      return [p];
    },
  },
  {
    id: 'swot', name: 'SWOT Analysis', group: 'Whiteboard', format: 'whiteboard', styles: ['ocean', 'sage'],
    description: 'Strengths, weaknesses, opportunities and threats in four quadrants.', tags: 'swot strategy business analysis',
    build: (ctx) => {
      const p = board(ctx, 'SWOT Analysis', 'Brand or project name');
      const q: [string, string, string[]][] = [
        ['Strengths', p.c.accent4, ['Loyal customers', 'Strong brand']],
        ['Weaknesses', p.c.accent3, ['Small team', 'Old website']],
        ['Opportunities', p.c.accent1, ['New markets', 'Partnerships']],
        ['Threats', p.c.accent2, ['New competitors', 'Rising costs']],
      ];
      q.forEach(([t, color, notes], i) => {
        const x = 0.03 + (i % 2) * 0.475, y = 0.15 + Math.floor(i / 2) * 0.42;
        p.shape('roundRect', [x, y, 0.46, 0.4], color, { fillOpacity: 0.15, stroke: color, sw: 3, name: 'Quadrant' });
        p.text('Quadrant title', t, [x + 0.02, y + 0.02, 0.3, 0.06], { size: 60, font: 'heading', bold: true, color: '#111827' });
        p.text('Letter', t[0], [x + 0.36, y + 0.0, 0.09, 0.14], { size: 180, font: 'heading', bold: true, color, align: 'right', opacity: 0.6 });
        notes.forEach((n, j) => p.sticky(n, [x + 0.03 + j * 0.11, y + 0.12, 0.09, 0], NOTE[(i + j) % NOTE.length], j ? 2 : -2));
      });
      return [p];
    },
  },
  {
    id: 'flowchart', name: 'Flowchart', group: 'Whiteboard', format: 'whiteboard', styles: ['mono', 'tech'],
    description: 'Start, steps, a decision and end, connected with arrows.', tags: 'flow process diagram decision journey',
    build: (ctx) => {
      const p = board(ctx, 'Order Process', 'Edit the boxes; drag arrows to reconnect.');
      const c = p.c;
      const node = (kind: 'ellipse' | 'roundRect' | 'diamond', t: string, x: number, y: number, color: string, w = 0.13, h = 0.12) =>
        p.shape(kind, [x - w / 2, y - h / 2, w, h], color, { text: t, textOpts: { size: 40, color: kind === 'diamond' ? '#111827' : '#ffffff' }, name: 'Flow step', shadow: true });
      p.arrow(0.16, 0.45, 0.27, 0.45, '#374151');
      p.arrow(0.4, 0.45, 0.47, 0.45, '#374151');
      p.arrow(0.63, 0.45, 0.72, 0.45, '#374151');
      p.arrow(0.55, 0.53, 0.55, 0.68, '#374151');
      p.arrow(0.8, 0.51, 0.8, 0.68, '#374151');
      node('ellipse', 'Start', 0.1, 0.45, c.accent4);
      node('roundRect', 'Customer places order', 0.335, 0.45, c.accent1);
      node('diamond', 'In stock?', 0.55, 0.45, '#fde68a', 0.16, 0.16);
      node('roundRect', 'Pack & ship', 0.8, 0.45, c.accent1);
      node('roundRect', 'Order from supplier', 0.55, 0.75, c.accent2);
      node('ellipse', 'Done', 0.8, 0.75, c.accent4);
      p.text('Yes', 'Yes', [0.64, 0.38, 0.06, 0.04], { size: 34, bold: true, color: '#16a34a' });
      p.text('No', 'No', [0.565, 0.58, 0.06, 0.04], { size: 34, bold: true, color: '#dc2626' });
      return [p];
    },
  },
];
