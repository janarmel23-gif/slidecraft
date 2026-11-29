/**
 * School levels from preschool to upper secondary. A level tunes generated teaching decks:
 * text size, how many quiz choices students get, suggested styles and the class label.
 */
export type LevelId = 'preschool' | 'early' | 'primary' | 'upperPrimary' | 'lowerSecondary' | 'upperSecondary';

export interface Level {
  id: LevelId;
  label: string;
  /** Shown on slides and in pickers, e.g. "Grades 4–6". */
  grades: string;
  ages: string;
  short: string;
  /** Multiplies generated text sizes (younger readers get bigger text). */
  textScale: number;
  /** Most answer choices a quiz shows at this level. */
  maxOptions: number;
  /** Suggested design styles, best first. */
  styles: string[];
}

export const LEVELS: Level[] = [
  { id: 'preschool', label: 'Preschool', grades: 'Pre-K', ages: 'Ages 3–5', short: 'PK', textScale: 1.2, maxOptions: 2, styles: ['pastel', 'rainbow', 'crayon'] },
  { id: 'early', label: 'Early years', grades: 'Kindergarten', ages: 'Ages 4–6', short: 'K', textScale: 1.1, maxOptions: 3, styles: ['rainbow', 'crayon', 'pastel'] },
  { id: 'primary', label: 'Primary', grades: 'Grades 1–3', ages: 'Ages 6–9', short: '1–3', textScale: 1.05, maxOptions: 3, styles: ['crayon', 'classroom', 'rainbow'] },
  { id: 'upperPrimary', label: 'Upper primary', grades: 'Grades 4–6', ages: 'Ages 9–12', short: '4–6', textScale: 1, maxOptions: 4, styles: ['notebook', 'chalkboard', 'graphPaper'] },
  { id: 'lowerSecondary', label: 'Lower secondary', grades: 'Grades 7–9', ages: 'Ages 12–15', short: '7–9', textScale: 0.96, maxOptions: 4, styles: ['chalkboard', 'teal', 'notebook'] },
  { id: 'upperSecondary', label: 'Upper secondary', grades: 'Grades 10–12', ages: 'Ages 15–18', short: '10–12', textScale: 0.94, maxOptions: 4, styles: ['campus', 'mono', 'tech'] },
];

export const ALL_LEVELS: LevelId[] = LEVELS.map((l) => l.id);
/** Kindergarten to Grade 12 (everything except preschool). */
export const K12_LEVELS: LevelId[] = ALL_LEVELS.filter((l) => l !== 'preschool');
export const getLevel = (id: LevelId | undefined) => LEVELS.find((l) => l.id === id);

const startLabel = (l: Level) => (l.id === 'preschool' ? 'Pre-K' : l.id === 'early' ? 'K' : l.short.split('–')[0]);
const endLabel = (l: Level) => (l.id === 'preschool' ? 'Pre-K' : l.id === 'early' ? 'K' : l.short.split('–')[1]);

/** "Grades K–3", "Pre-K–K", "All grades"… for a template card. */
export function levelRange(ids: LevelId[] | undefined): string {
  if (!ids?.length) return '';
  if (ids.length === LEVELS.length) return 'All grades';
  const order = LEVELS.filter((l) => ids.includes(l.id));
  const first = order[0];
  const last = order[order.length - 1];
  if (first === last) return first.id === 'preschool' ? 'Preschool' : first.id === 'early' ? 'Kindergarten' : `Grades ${first.short}`;
  if (first.id === 'preschool') return `Pre-K–${last.id === 'early' ? 'K' : `Grade ${endLabel(last)}`}`;
  return `Grades ${startLabel(first)}–${endLabel(last)}`;
}

/** School subjects for teaching templates. */
export type Subject = 'English' | 'Math' | 'Science' | 'Social Studies' | 'Arts' | 'PE & Health' | 'ICT' | 'Classroom';
export const SUBJECTS: { id: Subject; icon: string }[] = [
  { id: 'English', icon: '📖' },
  { id: 'Math', icon: '➗' },
  { id: 'Science', icon: '🔬' },
  { id: 'Social Studies', icon: '🌍' },
  { id: 'Arts', icon: '🎨' },
  { id: 'PE & Health', icon: '⚽' },
  { id: 'ICT', icon: '💻' },
  { id: 'Classroom', icon: '🍎' },
];
