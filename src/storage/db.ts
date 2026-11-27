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

class SlideCraftDB extends Dexie {
  decks!: Table<Presentation, string>;
  assets!: Table<AssetRecord, string>;

  constructor() {
    super('slidecraft');
    this.version(1).stores({
      decks: 'id, updatedAt, title',
      assets: 'id, createdAt',
    });
  }
}

export const db = new SlideCraftDB();
