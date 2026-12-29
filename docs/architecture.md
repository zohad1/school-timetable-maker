# Architecture

```mermaid
flowchart LR
  list[List from a spreadsheet] -->|readTable| school[School]
  school -->|problemsOf| before[What cannot work]
  school --> search[Search, in a worker]
  search -->|lessons with a place| board[Board]
  board -->|placesFor| hand[Moving by hand]
  board -->|coversFor| cover[Somebody is ill]
  board --> print[Print]
  school <--> store[(IndexedDB)]
  store <--> file[Saved file]
```

| Folder | What is in it |
| --- | --- |
| `packages/timetable` | The engine. It knows nothing about a browser, and has no dependencies |
| `apps/web` | The website. `features` has one folder for each page, `lib` has storage, the worker and the wording |
| `lab` | Measurements with made-up schools |
| `docs/adr` | Decisions, with what they were compared with |

## The engine

| File | Task |
| --- | --- |
| `school.ts` | What a school, a course and a lesson are. A time is one number: day × 16 + period |
| `table.ts` | Reads and writes the list, and names the lines that are wrong |
| `problems.ts` | Finds what no timetable can solve |
| `search.ts` | Finds a timetable |
| `board.ts` | What is where, why a card cannot be somewhere, chains of changes, and covers |
| `example.ts` | Makes up schools for the tests, the measurements and the example |

## Rules

- A finished timetable never has a clash. If a lesson finds no place, it stays beside the board.
- Each change makes a new list of lessons. So undo is only an older list.
- The school is saved after each change. If the browser cannot save, the page says so.
- The page makes no requests to other addresses. The security headers in `vercel.json` do not allow any.
