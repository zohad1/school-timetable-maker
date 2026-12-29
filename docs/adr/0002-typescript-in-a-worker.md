# 2. TypeScript in a worker

## The question

The search needs a fast computer. Where should it run, and in which language?

## Compared

| Way | For | Against |
| --- | --- | --- |
| A server | Always the same speed | Names of teachers leave the school. Costs money when many use it. The free plans stop long calculations |
| Rust as WebAssembly, in the browser | The fastest. Our first trial found a week for 100 classes in 0.7 s | A second language and a second build. Moving by hand needs the same rules, so they would exist twice |
| TypeScript in a worker, in the browser | One language, and one set of rules for the search and the board | Slower |

## Decided

TypeScript in a worker. It needs about 2 seconds for 30 classes and 17 seconds for 100. Nobody plans a school often enough to notice the difference.
