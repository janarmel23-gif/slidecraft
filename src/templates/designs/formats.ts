/**
 * Design formats grouped like a "Create a design" menu. Sizes are in design pixels; print
 * formats use a screen-friendly resolution with the real proportions (A4, US Letter, 3.5×2 in…).
 */
export type FormatGroup =
  | 'Presentation'
  | 'Social Media'
  | 'Video'
  | 'Print'
  | 'Doc'
  | 'Whiteboard'
  | 'Sheet'
  | 'Code'
  | 'Website'
  | 'Email'
  | 'Photo Editor';

export const FORMAT_GROUPS: { id: FormatGroup; icon: string; blurb: string }[] = [
  { id: 'Presentation', icon: '🖥️', blurb: 'Slides for talks, lessons and pitches' },
  { id: 'Social Media', icon: '💬', blurb: 'Posts, stories, covers and thumbnails' },
  { id: 'Video', icon: '🎬', blurb: 'Animated scenes that play like a video' },
  { id: 'Print', icon: '🖨️', blurb: 'Flyers, posters, cards, certificates' },
  { id: 'Doc', icon: '📄', blurb: 'Proposals, reports, notes and letters' },
  { id: 'Whiteboard', icon: '🧩', blurb: 'Brainstorms, mind maps and boards' },
  { id: 'Sheet', icon: '📊', blurb: 'Budgets, schedules and trackers' },
  { id: 'Code', icon: '⌨️', blurb: 'Code snippets, walkthroughs and API docs' },
  { id: 'Website', icon: '🌐', blurb: 'One-page sites you can share as .html' },
  { id: 'Email', icon: '✉️', blurb: 'Newsletters, promos and invitations' },
  { id: 'Photo Editor', icon: '🖼️', blurb: 'Collages, frames and photo layouts' },
];

export interface DesignFormat {
  id: string;
  group: FormatGroup;
  name: string;
  w: number;
  h: number;
  /** Shown under the name, e.g. "1080 × 1080 px" or "A4". */
  note?: string;
}

const f = (group: FormatGroup, id: string, name: string, w: number, h: number, note?: string): DesignFormat => ({ id, group, name, w, h, note });

export const FORMATS: DesignFormat[] = [
  f('Presentation', 'pres-16x9', 'Widescreen (16:9)', 1920, 1080),
  f('Presentation', 'pres-4x3', 'Standard (4:3)', 1440, 1080),
  f('Presentation', 'pres-mobile', 'Mobile-first (9:16)', 1080, 1920),
  f('Presentation', 'pres-a4', 'A4 landscape slides', 1754, 1240, 'A4'),

  f('Social Media', 'ig-post', 'Instagram Post (Square)', 1080, 1080),
  f('Social Media', 'ig-portrait', 'Instagram Post (Portrait)', 1080, 1350),
  f('Social Media', 'story', 'Story / Reel / TikTok', 1080, 1920),
  f('Social Media', 'fb-post', 'Facebook Post', 1200, 630),
  f('Social Media', 'fb-cover', 'Facebook Cover', 1640, 624),
  f('Social Media', 'x-post', 'X (Twitter) Post', 1600, 900),
  f('Social Media', 'li-post', 'LinkedIn Post', 1200, 1200),
  f('Social Media', 'li-banner', 'LinkedIn Banner', 1584, 396),
  f('Social Media', 'yt-thumb', 'YouTube Thumbnail', 1280, 720),
  f('Social Media', 'yt-banner', 'YouTube Channel Banner', 2560, 1440),
  f('Social Media', 'pin', 'Pinterest Pin', 1000, 1500),

  f('Video', 'video-hd', 'Video (16:9)', 1920, 1080),
  f('Video', 'video-vertical', 'Mobile Video (9:16)', 1080, 1920),
  f('Video', 'video-square', 'Square Video', 1080, 1080),

  f('Print', 'flyer', 'Flyer (A4)', 1240, 1754, 'A4 portrait'),
  f('Print', 'poster', 'Poster (18 × 24 in)', 1800, 2400),
  f('Print', 'bizcard', 'Business Card', 1050, 600, '3.5 × 2 in'),
  f('Print', 'certificate', 'Certificate', 1754, 1240, 'A4 landscape'),
  f('Print', 'invitation', 'Invitation (5 × 7 in)', 1050, 1470),
  f('Print', 'postcard', 'Postcard (6 × 4 in)', 1800, 1200),
  f('Print', 'menu', 'Menu (A4)', 1240, 1754, 'A4 portrait'),
  f('Print', 'resume', 'Resume (A4)', 1240, 1754, 'A4 portrait'),
  f('Print', 'brochure', 'Tri-fold Brochure', 1650, 1275, 'US Letter landscape'),

  f('Doc', 'doc-a4', 'Doc (A4)', 1240, 1754, 'A4 portrait'),
  f('Doc', 'doc-letter', 'Doc (US Letter)', 1275, 1650, '8.5 × 11 in'),

  f('Whiteboard', 'whiteboard', 'Whiteboard', 3840, 2160, 'Extra-large canvas'),

  f('Sheet', 'sheet', 'Sheet', 1754, 1240, 'A4 landscape'),

  f('Code', 'code-card', 'Code Snippet', 1600, 1000),
  f('Code', 'code-slides', 'Code Walkthrough', 1920, 1080),

  f('Website', 'website', 'Website (one page)', 1440, 3200, '1440 px wide'),

  f('Email', 'email', 'Email', 1200, 2600, '600 px email at 2×'),

  f('Photo Editor', 'photo-square', 'Photo (Square)', 1080, 1080),
  f('Photo Editor', 'photo-landscape', 'Photo (Landscape 3:2)', 1920, 1280),
  f('Photo Editor', 'photo-portrait', 'Photo (Portrait 4:5)', 1080, 1350),
];

export const getFormat = (id: string) => FORMATS.find((x) => x.id === id) ?? FORMATS[0];
export const formatsIn = (group: FormatGroup) => FORMATS.filter((x) => x.group === group);
export const formatLabel = (fmt: DesignFormat) => fmt.note ?? `${fmt.w} × ${fmt.h} px`;
