import { type Course, type School, slotOf } from './school.ts';
import { diceOf } from './search.ts';

const NAMES = [
  'Amna Tariq',
  'Bilal Ahmed',
  'Clara Weiss',
  'Danish Iqbal',
  'Elena Petrova',
  'Farah Naz',
  'George Mensah',
  'Hina Aslam',
  'Imran Shah',
  'Joana Silva',
  'Kamran Malik',
  'Laila Haddad',
  'Mehwish Khan',
  'Noah Berger',
  'Omar Farooq',
  'Priya Nair',
  'Qasim Raza',
  'Rosa Marin',
  'Sana Yousaf',
  'Tomas Novak',
  'Uzma Bibi',
  'Viktor Lund',
  'Waqas Anwar',
  'Yuki Mori',
  'Zainab Ali',
];

/** Subject, periods a week, doubles, and the shared room. Together 38 periods. */
const SUBJECTS: [name: string, weekly: number, doubles: number, room: string | null][] = [
  ['Mathematics', 6, 0, null],
  ['English', 6, 0, null],
  ['Urdu', 5, 0, null],
  ['Science', 5, 1, 'Laboratory'],
  ['Islamic Studies', 4, 0, null],
  ['Social Studies', 4, 0, null],
  ['Computer', 3, 1, 'Computer room'],
  ['Art', 2, 1, null],
  ['Sports', 2, 0, null],
  ['Library', 1, 0, null],
];
const MOST = 30;

/** A school that does not exist, with five days of eight periods and a short Friday. */
export function schoolOf(seed: number, count: number): School {
  const dice = diceOf(seed * 104_729 + 7);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((name, i) => ({
    name,
    periods: i === 4 ? 6 : 8,
  }));
  const classes = Array.from({ length: count }, (_, i) => {
    const name = `${6 + (Math.floor(i / 3) % 5)}${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[(i % 3) + 3 * Math.floor(i / 15)]}`;
    return { id: `c${i + 1}`, name };
  });
  const teachers: School['teachers'] = [];
  const load = new Map<string, number>();
  const courses: Course[] = [];
  const rooms: School['rooms'] = [];
  SUBJECTS.forEach(([subject, weekly, doubles, room]) => {
    let teacher = '';
    let place: string | null = null;
    let used = 0;
    for (const { id } of classes) {
      if (!teacher || (load.get(teacher) as number) + weekly > MOST) {
        teacher = `t${teachers.length + 1}`;
        const again = Math.floor(teachers.length / NAMES.length);
        const name = `${NAMES[teachers.length % NAMES.length]}${again ? ` ${again + 1}` : ''}`;
        // Some teachers only come on some days.
        const free = dice() < 0.15 ? Math.floor(dice() * 5) : -1;
        const away =
          free < 0
            ? []
            : Array.from({ length: days[free]?.periods ?? 0 }, (_, period) => slotOf(free, period));
        teachers.push({ id: teacher, name, away });
        load.set(teacher, 0);
      }
      if (room && (!place || used + weekly > 34)) {
        const number = rooms.filter((one) => one.name.startsWith(room)).length;
        place = `r${rooms.length + 1}`;
        rooms.push({ id: place, name: number ? `${room} ${number + 1}` : room });
        used = 0;
      }
      used += weekly;
      load.set(teacher, (load.get(teacher) as number) + weekly);
      courses.push({
        id: `${subject.toLowerCase().replaceAll(' ', '-')}-${id}`,
        subject,
        teacher,
        classes: [id],
        room: place,
        weekly,
        doubles,
      });
    }
  });
  return { name: 'Green Valley School', days, breaks: [4], teachers, classes, rooms, courses };
}
