# 1. Search by small changes

## The question

How does a computer find a week in which nobody has two lessons at a time?

## Compared

| Way | For | Against |
| --- | --- | --- |
| Hardest card first, each into the first free place | A few lines of code, done at once | Measured: in full weeks 7 to 12% of the cards find no place (`lab/by-hand.ts`) |
| An exact solver for whole numbers | Can prove that there is no solution | Megabytes to load, and free periods make the task much larger. If it is stopped early, there may be nothing |
| Small changes, with worse weeks allowed at first (simulated annealing) | There is a week at any moment, and it gets better with time. Wishes are only numbers | Cannot prove that something is impossible |

## Decided

Small changes. The impossible cases that happen in practice are found by counting, before the search starts.

A school with 30 classes and 1050 lessons has a week without a clash after about 2 seconds, and up to 45 classes no lesson was left over in our tests.
