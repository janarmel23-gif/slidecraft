import { SCHEMA_VERSION, type Presentation } from './types';

type Migration = (deck: Record<string, unknown>) => Record<string, unknown>;

/**
 * migrations[n] upgrades a deck saved at version n to version n + 1.
 * Add an entry here every time SCHEMA_VERSION is bumped.
 */
const migrations: Record<number, Migration> = {};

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
