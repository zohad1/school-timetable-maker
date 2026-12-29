import { byId, type Course, type School } from './school.ts';

/** A line of the list that could not be used, and why. Lines begin at 1. */
export interface Mistake {
  line: number;
  kind: 'missing' | 'number' | 'doubles' | 'twice';
  text: string;
}

export type Lists = Pick<School, 'teachers' | 'classes' | 'rooms' | 'courses'>;

export const HEAD = ['Class', 'Subject', 'Teacher', 'Periods a week', 'Doubles', 'Room'] as const;

const clean = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();
const key = (text: string) => clean(text).toLocaleLowerCase();

/** Cuts a line as a spreadsheet does. Text in quotes can have the separator in it. */
function cellsOf(line: string, by: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const sign = line[i] as string;
    if (quoted) {
      if (sign !== '"') cell += sign;
      else if (line[i + 1] === '"') {
        cell += sign;
        i += 1;
      } else quoted = false;
    } else if (sign === '"' && !cell) quoted = true;
    else if (sign === by) {
      cells.push(clean(cell));
      cell = '';
    } else cell += sign;
  }
  cells.push(clean(cell));
  return cells;
}

/** Where the digits begin in Latin, Arabic, Urdu, Hindi and Bengali. */
const ZEROS = [0x30, 0x660, 0x6f0, 0x966, 0x9e6];

function numberOf(text: string): number {
  const digits = Array.from(text, (sign) => {
    const code = sign.codePointAt(0) as number;
    const zero = ZEROS.find((one) => code >= one && code < one + 10);
    return zero === undefined ? 'x' : code - zero;
  }).join('');
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
}

/**
 * Reads a list with a line for each subject of each class, copied from a spreadsheet:
 * class, subject, teacher, periods a week, and if needed doubles and room. Classes that have the
 * lesson together are written with a plus, such as "7A + 7B". Teachers keep what is known of them.
 */
export function readTable(text: string, before?: Lists): { lists: Lists; mistakes: Mistake[] } {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const first = lines.find((line) => line.trim()) ?? '';
  const by = ['\t', ';', ','].find((sign) => first.includes(sign)) ?? '\t';
  const mistakes: Mistake[] = [];
  const found = {
    t: { all: [] as School['teachers'], known: new Map<string, string>() },
    c: { all: [] as School['classes'], known: new Map<string, string>() },
    r: { all: [] as School['rooms'], known: new Map<string, string>() },
  };
  const old = {
    t: new Map(before?.teachers.map((one) => [key(one.name), one])),
    c: new Map(before?.classes.map((one) => [key(one.name), one])),
    r: new Map(before?.rooms.map((one) => [key(one.name), one])),
  };
  const used = new Set(
    before ? [...before.teachers, ...before.classes, ...before.rooms].map(({ id }) => id) : [],
  );
  const idOf = (kind: 't' | 'c' | 'r', name: string): string => {
    const { all, known } = found[kind];
    const its = known.get(key(name));
    if (its) return its;
    const was = old[kind].get(key(name));
    let id = was?.id;
    for (let n = 1; !id; n++) if (!used.has(`${kind}${n}`)) id = `${kind}${n}`;
    used.add(id);
    known.set(key(name), id);
    if (kind === 't') found.t.all.push({ id, name, away: old.t.get(key(name))?.away ?? [] });
    else all.push({ id, name } as never);
    return id;
  };

  const courses: Course[] = [];
  const seen = new Set<string>();
  let begun = false;
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    const cells = cellsOf(line, by);
    const [group = '', subject = '', teacher = '', periods = '', doubles = '', room = ''] = cells;
    const wrong = (kind: Mistake['kind'], what: string) => {
      mistakes.push({ line: i + 1, kind, text: what });
    };
    // The first line often says what is in the columns.
    const isHead = !begun && Number.isNaN(numberOf(periods)) && Boolean(periods);
    begun = true;
    if (isHead) continue;
    if (!group || !subject || !teacher || !periods) {
      const at = [group, subject, teacher, periods].indexOf('');
      wrong('missing', HEAD[at] as string);
      continue;
    }
    const weekly = numberOf(periods);
    if (!(weekly >= 1 && weekly <= 60)) {
      wrong('number', periods);
      continue;
    }
    const long = doubles ? numberOf(doubles) : 0;
    if (!(long * 2 <= weekly)) {
      wrong('doubles', doubles);
      continue;
    }
    const names = group.split('+').map(clean).filter(Boolean);
    if (!names.length) {
      wrong('missing', HEAD[0]);
      continue;
    }
    const id = [...names, subject, teacher].map(key).join('|');
    if (seen.has(id)) {
      wrong('twice', `${group}, ${subject}`);
      continue;
    }
    seen.add(id);
    courses.push({
      id,
      subject,
      teacher: idOf('t', teacher),
      classes: [...new Set(names.map((name) => idOf('c', name)))],
      room: room ? idOf('r', room) : null,
      weekly,
      doubles: long,
    });
  }
  const lists = { teachers: found.t.all, classes: found.c.all, rooms: found.r.all, courses };
  return { lists, mistakes };
}

const quoted = (text: string) => (/[\t"\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

/** The same list again, to be copied into a spreadsheet or changed by hand. */
export function writeTable({ teachers, classes, rooms, courses }: Lists): string {
  const names = [byId(teachers), byId(classes), byId(rooms)] as const;
  const lines = courses.map((course) => [
    course.classes.map((id) => names[1].get(id)?.name ?? '').join(' + '),
    course.subject,
    names[0].get(course.teacher)?.name ?? '',
    String(course.weekly),
    course.doubles ? String(course.doubles) : '',
    course.room ? (names[2].get(course.room)?.name ?? '') : '',
  ]);
  return [HEAD, ...lines].map((line) => line.map(quoted).join('\t').trimEnd()).join('\n');
}
