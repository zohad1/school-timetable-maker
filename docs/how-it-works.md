# How it works

## From the list to the cards

Each line of the list is a course: 7A has mathematics with Amna, six periods a week. A course becomes cards. Two of them can be joined to a double lesson. If classes have a lesson together ("7A + 7B"), it is one card that is on the board of both.

## What cannot work

Some lists have no solution, however long one searches. The program counts before it searches: does each class, teacher and shared room have enough time in the week, and does the teacher have places for the double lessons? A sentence says who has too much.

## The search

1. All cards get a random place.
2. One card moves to another place, or two change places. The search looks at what this costs: a clash is the worst, then too much of a subject on one day, a class that has to wait, and a free period of a teacher.
3. A better week is always taken. At the beginning a worse one is often taken as well, and later more and more seldom. Without this the search gets stuck in the first week that is only fairly good. The method is called simulated annealing.
4. When there is no clash left, the rest of the time goes into fewer free periods. "Good enough" stops at once.

Cards that are pinned stay where they are. So you can pin half of the week and make the other half again.

## Moving a card

In a full week each place has a card already. If you want mathematics on Monday, what is on Monday has to go. It goes to where mathematics was. If its teacher is busy at that time, the lesson that keeps the teacher busy goes to Monday in turn, and so on. This chain ends when everybody has one lesson at a time again. Before a place is offered, the whole chain is checked, and chains with more than eight others are left out. Mathematicians know this as a Kempe chain.

Measured in full weeks (`lab/by-hand.ts`):

| Classes | Cards that can go to a free place | With a swap of two | With chains |
| --- | --- | --- | --- |
| 8 | 0% | 57% | 97% |
| 15 | 0% | 42% | 91% |
| 30 | 0% | 38% | 84% |

## Somebody is ill

For each lesson of the day, the program looks at who is in school and has no lesson then. Teachers of the same subject come first, then those who know the class, and among them the ones with fewer lessons on that day. Nobody is planned twice at the same time.

## How well it works

Five made-up schools of each size. "Without a place" and "Classes that wait" show all five.

| Classes | Teachers | Lessons | First without a clash | Time | Without a place at the end | Free periods of a teacher in a week | Classes that wait | Moves a second |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 8 | 16 | 280 | 0.2 s | 4.6 s | 0, 0, 0, 0, 0 | 0.3 | 0, 0, 0, 0, 0 | 1.5 M |
| 15 | 23 | 525 | 0.9 s | 6 s | 0, 0, 0, 0, 0 | 1.0 | 0, 0, 0, 0, 0 | 2.1 M |
| 30 | 40 | 1050 | 2.1 s | 9 s | 0, 0, 0, 0, 0 | 1.6 | 0, 0, 0, 0, 0 | 2.1 M |
| 45 | 61 | 1575 | 3.7 s | 12 s | 0, 0, 0, 0, 0 | 1.7 | 0, 0, 0, 0, 0 | 1.7 M |
| 60 | 78 | 2100 | 4.5 s | 15 s | 0, 0, 0, 1, 0 | 2.8 | 0, 0, 0, 2, 0 | 0.2 M |
| 100 | 132 | 3500 | 17.4 s | 23 s | 4, 0, 0, 1, 0 | 2.5 | 5, 0, 0, 2, 0 | 0.3 M |

This is one try. The website makes up to three if a lesson is left over.

The schools are made up: 38 periods with a short Friday, ten subjects, double lessons, teachers who come on some days only, and shared rooms for science, computers and sports. In all of them the weeks of the classes are full, which is the hardest case.

## What it cannot do

- **It has not planned a real school yet.** All numbers are from made-up schools.
- It does not split a class into groups that have different lessons at the same time.
- Weeks that change (week A and week B) are not possible.
- A subject cannot be given a wish such as "mathematics in the morning". Pin the cards instead.
- It does not know who may teach what. For a cover it only sees who teaches the subject somewhere else.
- It works on one device at a time. There is no shared editing, because there is no server.
