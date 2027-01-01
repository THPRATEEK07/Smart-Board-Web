import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SlideDeck } from './types';

const PRESENTATIONS_DB_NAME = 'sketora-presentations';
const PRESENTATIONS_DB_VERSION = 1;

interface PresentationsSchema extends DBSchema {
  decks: {
    key: string;
    value: SlideDeck & { updatedAt: number };
    indexes: { 'by-updated': number };
  };
}

export interface PresentationSummary {
  id: string;
  title: string;
  slideCount: number;
  updatedAt: number;
}

let dbPromise: Promise<IDBPDatabase<PresentationsSchema>> | null = null;

function getPresentationsDb(): Promise<IDBPDatabase<PresentationsSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PresentationsSchema>(PRESENTATIONS_DB_NAME, PRESENTATIONS_DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('decks')) {
          const store = db.createObjectStore('decks', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function savePresentationDeck(deck: SlideDeck): Promise<void> {
  const db = await getPresentationsDb();
  await db.put('decks', {
    ...deck,
    updatedAt: Date.now(),
  });
}

export async function listPresentationSummaries(): Promise<PresentationSummary[]> {
  const db = await getPresentationsDb();
  const rows = await db.getAllFromIndex('decks', 'by-updated');
  return rows
    .slice()
    .reverse()
    .map((d) => ({
      id: d.id,
      title: d.title,
      slideCount: d.slides.length,
      updatedAt: d.updatedAt,
    }));
}

export async function loadPresentationDeck(id: string): Promise<SlideDeck | null> {
  const db = await getPresentationsDb();
  return (await db.get('decks', id)) ?? null;
}

export async function deletePresentationDeck(id: string): Promise<void> {
  const db = await getPresentationsDb();
  await db.delete('decks', id);
}
