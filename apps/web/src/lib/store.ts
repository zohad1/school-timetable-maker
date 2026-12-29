import type { Lesson, School } from '@timetable/engine';
import { type DBSchema, openDB } from 'idb';

export interface Saved {
  id: string;
  school: School;
  lessons: Lesson[];
  /** Milliseconds, as from Date.now. */
  changed: number;
}

interface Store extends DBSchema {
  schools: { key: string; value: Saved };
}

const open = () =>
  openDB<Store>('school-timetable-maker', 1, {
    upgrade(db) {
      db.createObjectStore('schools', { keyPath: 'id' });
    },
  });
let database: ReturnType<typeof open> | null = null;
const db = () => {
  database ??= open();
  return database;
};

export const listSchools = async () =>
  (await (await db()).getAll('schools')).sort((a, b) => b.changed - a.changed);
export const getSchool = async (id: string) => (await db()).get('schools', id);
export const saveSchool = async (saved: Saved) => {
  await (await db()).put('schools', saved);
};
export const removeSchool = async (id: string) => (await db()).delete('schools', id);

/** Makes a new one and says its name in the address. */
export async function addSchool(school: School, lessons: Lesson[] = []): Promise<string> {
  const id = crypto.randomUUID().slice(0, 8);
  await saveSchool({ id, school, lessons, changed: Date.now() });
  return id;
}

/** Offers a file to save. */
export function download(name: string, text: string, type: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
