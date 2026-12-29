import {
  byId,
  type Course,
  cardsOf,
  DAY,
  type Lesson,
  perDay,
  type School,
  slotsOf,
  startsOf,
} from './school.ts';

/** What it costs to break a rule. The first four never stay in a finished timetable. */
const COST = {
  /** A teacher, a class or a room has two lessons at once, or a teacher is not there. */
  clash: 24,
  /** Too much of one subject on a day. */
  crowded: 9,
  /** A class has to wait for its next lesson, or comes later than the others. */
  waiting: 9,
  /** A teacher has a free period between two lessons. */
  gap: 1,
};
const HOT = 7;
const COLD = 0.35;

/** Free periods before the last lesson of a day, for each possible day. */
const holes = new Uint8Array(1 << DAY);
/** The same, but only after the first lesson. */
const gaps = new Uint8Array(1 << DAY);
for (let day = 1; day < 1 << DAY; day++) {
  let count = 0;
  for (let rest = day; rest; rest &= rest - 1) count += 1;
  const last = 32 - Math.clz32(day);
  const first = 31 - Math.clz32(day & -day);
  holes[day] = last - count;
  gaps[day] = last - first - count;
}

export interface Progress {
  /** Lessons that still break a rule that must not be broken. */
  clashes: number;
  /** All that could be better. */
  cost: number;
  moves: number;
}

/** A random number maker that gives the same numbers for the same seed. */
export function diceOf(seed: number) {
  let state = seed | 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/**
 * Looks for a timetable. It begins with a bad one, and moves lessons around: always when that
 * helps, and at the beginning often also when it does not, so that it finds a way out of corners.
 */
export class Search {
  readonly #school: School;
  readonly #lessons: Lesson[];
  readonly #dice: () => number;
  /** Numbers of the teacher, the room and the classes of each lesson. All are kept in one list. */
  readonly #teacher: Int32Array;
  readonly #room: Int32Array;
  readonly #groups: Int32Array[];
  readonly #course: Int32Array;
  readonly #limit: Int32Array;
  readonly #starts: Int32Array[];
  readonly #movable: Int32Array;
  readonly #slot: Int32Array;
  /** How many lessons somebody has at a time. */
  readonly #busy: Uint8Array;
  readonly #away: Uint8Array;
  /** The lesson that a class has at a time, plus one. */
  readonly #here: Int32Array;
  /** One bit for each period of a day that is not free. */
  readonly #days: Uint16Array;
  readonly #daily: Uint8Array;
  readonly #firstClass: number;
  readonly #firstRoom: number;
  #cost = 0;
  #clash = 0;
  #moves = 0;
  #best: Int32Array;
  #least = Number.POSITIVE_INFINITY;
  #leastClash = 0;

  constructor(school: School, before: readonly Lesson[] = [], seed = 1) {
    this.#school = school;
    this.#dice = diceOf(seed * 7919 + 1);
    const known = byId(before);
    this.#lessons = school.courses.flatMap(cardsOf).map((card) => {
      const old = known.get(card.id);
      const same = old?.length === card.length && old.fixed;
      return same ? { ...card, slot: old.slot, fixed: old.slot !== null } : card;
    });
    const count = this.#lessons.length;
    const [teachers, classes, rooms] = [school.teachers, school.classes, school.rooms].map(
      (all) => new Map(all.map(({ id }, i) => [id, i])),
    ) as [Map<string, number>, Map<string, number>, Map<string, number>];
    const courses = new Map(school.courses.map((course, i) => [course.id, { course, i }]));
    this.#firstClass = teachers.size;
    this.#firstRoom = teachers.size + classes.size;
    const all = this.#firstRoom + rooms.size;
    const week = school.days.length * DAY;

    this.#teacher = new Int32Array(count);
    this.#room = new Int32Array(count).fill(-1);
    this.#groups = [];
    this.#course = new Int32Array(count);
    this.#limit = Int32Array.from(school.courses, (one) => perDay(school, one));
    this.#slot = new Int32Array(count).fill(-1);
    this.#busy = new Uint8Array(all * week);
    this.#away = new Uint8Array(teachers.size * week);
    this.#here = new Int32Array(classes.size * week);
    this.#days = new Uint16Array(all * school.days.length);
    this.#daily = new Uint8Array(school.courses.length * school.days.length);
    this.#starts = ([1, 2] as const).map((length) => Int32Array.from(startsOf(school, length)));
    this.#best = this.#slot;

    school.teachers.forEach(({ away }, i) => {
      for (const slot of away) if (slot < week) this.#away[i * week + slot] = 1;
    });
    this.#lessons.forEach((lesson, i) => {
      const { course, i: number } = courses.get(lesson.course) as { course: Course; i: number };
      this.#course[i] = number;
      this.#teacher[i] = teachers.get(course.teacher) as number;
      if (course.room !== null)
        this.#room[i] = this.#firstRoom + (rooms.get(course.room) as number);
      this.#groups.push(
        Int32Array.from(course.classes, (id) => this.#firstClass + (classes.get(id) as number)),
      );
    });
    this.#movable = Int32Array.from(this.#lessons.keys()).filter(
      (i) => !(this.#lessons[i] as Lesson).fixed,
    );
    this.#begin();
  }

  get progress(): Progress {
    return { clashes: this.#leastClash, cost: this.#least, moves: this.#moves };
  }

  /** Puts each lesson where its class has nothing yet. */
  #begin() {
    this.#lessons.forEach(({ slot }, i) => {
      if (slot !== null) this.#put(i, slot);
    });
    const long = [...this.#movable].sort((a, b) => this.#lengthOf(b) - this.#lengthOf(a));
    for (const i of long) {
      const starts = this.#starts[this.#lengthOf(i) - 1] as Int32Array;
      if (!starts.length) continue;
      const from = Math.floor(this.#dice() * starts.length);
      let place = starts[from] as number;
      for (let k = 0; k < starts.length; k++) {
        const slot = starts[(from + k) % starts.length] as number;
        if (this.#isFree(i, slot)) {
          place = slot;
          break;
        }
      }
      this.#put(i, place);
    }
    this.#keep();
  }

  #lengthOf(i: number) {
    return (this.#lessons[i] as Lesson).length;
  }

  #isFree(i: number, slot: number) {
    const week = this.#school.days.length * DAY;
    for (const group of this.#groups[i] as Int32Array) {
      for (let k = 0; k < this.#lengthOf(i); k++) {
        if (this.#busy[group * week + slot + k]) return false;
      }
    }
    return true;
  }

  #keep() {
    this.#least = this.#cost;
    this.#leastClash = this.#clash;
    this.#best = this.#slot.slice();
  }

  /** One more, or one less, for a teacher, a class or a room. */
  #tally(who: number, slot: number, add: boolean) {
    const days = this.#school.days.length;
    const at = who * days * DAY + slot;
    const before = this.#busy[at] as number;
    this.#busy[at] = add ? before + 1 : before - 1;
    if (add ? before > 0 : before > 1) this.#clash += add ? 1 : -1;
    if (add ? before > 0 : before !== 1) return;
    if (who >= this.#firstRoom) return;
    const day = who * days + (slot >> 4);
    const old = this.#days[day] as number;
    const now = old ^ (1 << (slot & 15));
    this.#days[day] = now;
    if (who < this.#firstClass) {
      this.#cost += COST.gap * ((gaps[now] as number) - (gaps[old] as number));
    } else this.#cost += COST.waiting * ((holes[now] as number) - (holes[old] as number));
  }

  #change(i: number, slot: number, add: boolean) {
    const days = this.#school.days.length;
    const teacher = this.#teacher[i] as number;
    const room = this.#room[i] as number;
    const groups = this.#groups[i] as Int32Array;
    const length = this.#lengthOf(i);
    const clash = this.#clash;
    for (let k = slot; k < slot + length; k++) {
      this.#tally(teacher, k, add);
      if (this.#away[teacher * days * DAY + k]) this.#clash += add ? 1 : -1;
      if (room >= 0) this.#tally(room, k, add);
      for (const group of groups) {
        this.#tally(group, k, add);
        const at = (group - this.#firstClass) * days * DAY + k;
        if (add) this.#here[at] = i + 1;
        else if (this.#here[at] === i + 1) this.#here[at] = 0;
      }
    }
    this.#cost += COST.clash * (this.#clash - clash);
    const course = this.#course[i] as number;
    const day = course * days + (slot >> 4);
    const limit = this.#limit[course] as number;
    const before = this.#daily[day] as number;
    const after = add ? before + length : before - length;
    this.#daily[day] = after;
    this.#cost += COST.crowded * (Math.max(0, after - limit) - Math.max(0, before - limit));
  }

  #put(i: number, slot: number) {
    this.#change(i, slot, true);
    this.#slot[i] = slot;
  }

  #take(i: number) {
    this.#change(i, this.#slot[i] as number, false);
  }

  /** Works for so many moves. The share of the time that is over says how brave it still is. */
  run(moves: number, share: number): Progress {
    const heat = HOT * (COLD / HOT) ** Math.min(1, share);
    const { length } = this.#movable;
    if (!length) return this.progress;
    const week = this.#school.days.length * DAY;
    const out: number[] = [];
    for (let n = 0; n < moves; n++) {
      this.#moves += 1;
      const i = this.#movable[Math.floor(this.#dice() * length)] as number;
      const from = this.#slot[i] as number;
      const size = this.#lengthOf(i);
      const starts = this.#starts[size - 1] as Int32Array;
      const to = starts[Math.floor(this.#dice() * starts.length)] as number | undefined;
      if (to === undefined || from < 0 || Math.abs(to - from) < size) continue;
      // What the classes have there goes to where this lesson was.
      out.length = 0;
      let possible = true;
      for (const group of this.#groups[i] as Int32Array) {
        for (let k = 0; k < size; k++) {
          const other = (this.#here[(group - this.#firstClass) * week + to + k] as number) - 1;
          if (other < 0 || out.includes(other)) continue;
          const at = this.#slot[other] as number;
          const inside = at >= to && at + this.#lengthOf(other) <= to + size;
          if (!inside || (this.#lessons[other] as Lesson).fixed) possible = false;
          else out.push(other);
        }
      }
      if (!possible) continue;
      const [cost, by] = [this.#cost, from - to];
      this.#take(i);
      for (const other of out) this.#take(other);
      this.#put(i, to);
      for (const other of out) this.#put(other, (this.#slot[other] as number) + by);
      const worse = this.#cost - cost;
      if (worse > 0 && this.#dice() >= Math.exp(-worse / heat)) {
        this.#take(i);
        for (const other of out) this.#take(other);
        this.#put(i, from);
        for (const other of out) this.#put(other, (this.#slot[other] as number) - by);
      } else if (this.#cost < this.#least) this.#keep();
    }
    return this.progress;
  }

  /** The best timetable until now. Lessons that clash are taken out, and have no place. */
  get lessons(): Lesson[] {
    const { days, teachers } = this.#school;
    const week = days.length * DAY;
    const taken = new Set<number>();
    const place = (i: number, slot: number) => {
      const who = [this.#teacher[i] as number, ...(this.#groups[i] as Int32Array)];
      if ((this.#room[i] as number) >= 0) who.push(this.#room[i] as number);
      const keys: number[] = [];
      for (let k = slot; k < slot + this.#lengthOf(i); k++) {
        if (this.#away[(this.#teacher[i] as number) * week + k]) return false;
        for (const one of who) keys.push(one * week + k);
      }
      if (keys.some((key) => taken.has(key))) return false;
      for (const key of keys) taken.add(key);
      return true;
    };
    const found = this.#lessons.map((lesson) => ({ ...lesson }));
    const order = [...found.keys()].sort(
      (a, b) =>
        Number(found[b]?.fixed) - Number(found[a]?.fixed) || this.#lengthOf(b) - this.#lengthOf(a),
    );
    const left: number[] = [];
    for (const i of order) {
      const lesson = found[i] as Lesson;
      const slot = this.#best[i] as number;
      // What somebody put there by hand stays there, and is shown as a mistake.
      if (lesson.fixed) place(i, slot);
      else if (slot >= 0 && place(i, slot)) lesson.slot = slot;
      else left.push(i);
    }
    for (const i of left) {
      const starts = this.#starts[this.#lengthOf(i) - 1] as Int32Array;
      const slot = starts.find((one) => place(i, one));
      (found[i] as Lesson).slot = slot ?? null;
    }
    return teachers.length ? found : [];
  }
}

/** Looks for a timetable for so many moves, without a break in between. */
export function solve(school: School, before: readonly Lesson[], moves: number, seed = 1) {
  const search = new Search(school, before, seed);
  const step = 20_000;
  for (let done = 0; done < moves; done += step) {
    search.run(step, done / moves);
    if (search.progress.cost === 0) break;
  }
  return { lessons: search.lessons, ...search.progress };
}

export const periodsOf = (school: School) => slotsOf(school).length;

/** Milliseconds that a good week takes. A larger school needs longer. */
export const timeFor = (school: School) => Math.min(30_000, 3000 + 200 * school.classes.length);
