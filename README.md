# School Timetable Maker

[![CI](https://github.com/zohad1/school-timetable-maker/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/zohad1/school-timetable-maker/actions/workflows/ci.yml)

**Try it: [school-timetable-maker-red.vercel.app](https://school-timetable-maker-red.vercel.app)**

**A week for the whole school, in seconds.** Paste the list of who teaches what. You get a timetable for each class and each teacher, without a clash. Then change it by hand, print it, and find out who covers when somebody is ill.

![The board of one class, with a card in the hand](docs/images/board.webp)

- **Starts from a spreadsheet.** Four columns are enough: class, subject, teacher, periods a week. Double lessons and shared rooms are two more. Names and numbers can be in Urdu, Arabic or Hindi, too.
- **Says what cannot work.** "7A has 50 periods of lessons, but the week has only 40." You read this before the search, and not after an hour.
- **Cards that make room.** In a full week no card can move alone. The board shows where a card can go if a few others change with it, and which ones.
- **Somebody is ill today.** For each lesson of the day you see who is free, who teaches the subject, and who knows the class. One tap sends the list to the teachers.
- **One sheet for each class and teacher**, on paper or as a PDF.
- **No account, no upload.** The names of teachers and classes stay in the browser. A file takes the school to another computer.

![The whole school on one board](docs/images/school.webp)

## Try it without a school

**Look at an example** makes up a school with 12 classes and plans its week while you wait.

## How well it works

Five made-up schools of each size, planned in the time that the website takes for one try. The numbers are the middle one of five, on a laptop.

| Classes | Teachers | Lessons a week | First week without a clash | Free periods of a teacher in a week |
| --- | --- | --- | --- | --- |
| 8 | 16 | 280 | 0.2 s | 0.3 |
| 15 | 23 | 525 | 0.9 s | 1.0 |
| 30 | 40 | 1050 | 2.1 s | 1.6 |
| 45 | 61 | 1575 | 3.7 s | 1.7 |
| 60 | 78 | 2100 | 4.5 s | 2.8 |
| 100 | 132 | 3500 | 17.4 s | 2.5 |

Up to 45 classes, every lesson of every school had a place. With 60 classes one lesson was left over in one of the five schools, and with 100 classes one and four lessons in two of them. The website then tries again, up to three times, and shows what is still left beside the board. **It has not planned a real school yet.**

[How it works](docs/how-it-works.md) also says what it cannot do.

## Run it

You need Node 22.18 or newer.

```bash
npm install
npm run dev      # the website, on port 5173
```

| Command | What it does |
| --- | --- |
| `npm test` | Tests for the search, the board, the list and the covers |
| `npm run test:e2e` | Goes the whole way in Chrome, on a computer and a phone, and counts the printed pages |
| `npm run measure` | Plans 30 made-up schools, each for as long as the website does |
| `node lab/by-hand.ts` | How far a school gets without a search, and how many cards can move |

## Deploy

A set of files, for example as one project on Vercel in the free plan. There are no settings and no keys.

## More

- [How it works, and what it cannot do](docs/how-it-works.md)
- [Architecture](docs/architecture.md) and [decisions](docs/adr)
- [Design notes](docs/design.md)

## License

[MIT](LICENSE)
