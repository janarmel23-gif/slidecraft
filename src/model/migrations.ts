import { SCHEMA_VERSION, type Presentation } from './types';

type Migration = (deck: Record<string, unknown>) => Record<string, unknown>;

/**
 * migrations[n] upgrades a deck saved at version n to version n + 1.
 * Add an entry here every time SCHEMA_VERSION is bumped.
 */
const migrations: Record<number, Migration> = {
  /** v1 → v2: per-element `animations` arrays move into an ordered per-slide `timeline`. */
  1: (deck) => {
    const slides = (deck.slides as Record<string, unknown>[] | undefined) ?? [];
    for (const slide of slides) {
      const elements = (slide.elements as Record<string, unknown>[] | undefined) ?? [];
      const timeline: Record<string, unknown>[] = [];
      for (const el of elements) {
        const anims = (el.animations as Record<string, unknown>[] | undefined) ?? [];
        for (const a of anims) {
          const { path: _path, ...rest } = a;
          timeline.push({ ...rest, elementId: el.id });
        }
        delete el.animations;
      }
      slide.timeline = timeline;
    }
    return deck;
  },
};

export function migrate(raw: unknown): Presentation {
  if (!raw || typeof raw !== 'object') throw new Error('Not a SlideCraft presentation');
  let deck = raw as Record<string, unknown>;
  let version = typeof deck.version === 'number' ? deck.version : 1;
  if (version > SCHEMA_VERSION) {
    throw new Error(
      `This deck was saved by a newer SlideCraft (format v${version}). Please update the app.`,
    );
  }
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new Error(`No migration from format v${version}`);
    deck = step(deck);
    version += 1;
    deck.version = version;
  }
  return deck as unknown as Presentation;
}
