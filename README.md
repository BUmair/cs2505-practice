# CS 2505 Prep

A study app for the CS 2505 final exam. It covers C, Bash and x86-64 assembly.

## What it has

- **Practice exams.** Each new exam is built from a question bank and question generators. It avoids questions you saw in your last tries.
- **Exam sets.** Full exams with worked answers.
- **Lessons.** Short notes on each topic, with a "test out" quiz.
- **Quizzes and pre-exams.** Quick checks and warm-up tests.
- **Mistake tracker.** See what you missed and practice it again.
- **Dashboard.** A readiness score for each subject and topic.
- **Progress tools.** Export, import or reset your progress.

## How to use it

Open `index.html` in a browser, or host the folder on any static site host such as GitHub Pages. No build step and no install are needed.

To start on the practice exams, open `app.html#/exams/practice`.

## Your data

Progress is saved in your browser only (localStorage). Nothing is sent to a server. Use Export progress on the dashboard to move it to another browser.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Home page |
| `app.html` | The study app |
| `css/app.css` | Styles |
| `js/app.js` | Pages, routing and events |
| `js/engine.js` | Scoring, mastery and readiness |
| `js/bank.js`, `js/gen.js` | Question bank and generators |
| `js/lessons.js`, `js/examsets.js` | Lessons and exam sets |
| `js/classmates.js`, `js/util.js` | Partner review and helpers |

## Note

Answers are worked answers.
