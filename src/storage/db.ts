import Dexie, { type Table } from 'dexie';
import type { Presentation } from '../model/types';

export interface AssetRecord {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  width?: number;
  height?: number;
  createdAt: number;
}

/** A saved snapshot of a deck for Version history. */
export interface VersionRecord {
  id: string;
  deckId: string;
  createdAt: number;
  label: string;
  deck: Presentation;
}

/** Brand Kit: colours, fonts and logos reused across decks. */
export interface BrandKitRecord {
  id: string;
  name: string;
  colors: string[];
  headingFont: string;
  bodyFont: string;
  logoAssetIds: string[];
  updatedAt: number;
}

class SlideCraftDB extends Dexie {
  decks!: Table<Presentation, string>;
  assets!: Table<AssetRecord, string>;
  versions!: Table<VersionRecord, string>;
  brandKits!: Table<BrandKitRecord, string>;

  constructor() {
    super('slidecraft');
    this.version(1).stores({
      decks: 'id, updatedAt, title',
      assets: 'id, createdAt',
    });
    this.version(2).stores({
      decks: 'id, updatedAt, title',
      assets: 'id, createdAt',
      versions: 'id, deckId, createdAt',
      brandKits: 'id, updatedAt',
    });
  }
}

export const db = new SlideCraftDB();
