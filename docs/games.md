# Game modes

LessonLab gives students four ways to review the same lesson content. The Game tab is a mode catalog; Millionaire is the default when the lesson has game questions, and Memory Match is the default for cards-only lessons.

| Mode | Content | Scored? |
| --- | --- | --- |
| Millionaire | Game questions | Yes |
| Speed Round | Game questions | Yes |
| Survival | Game questions | Yes |
| Memory Match | Study cards | No — practice |

## Shared session behavior

All game attempts use the `Attempt` table with a `gameKind` value and a mode-specific `state` JSON object. `AttemptAnswer` stores responses for Millionaire, Speed Round, and Survival; Memory Match keeps its board and move count in `state` without question-answer rows.

- One active session is kept per student, lesson, and game kind.
- Reloading resumes the active session with its question, score, and mode state.
- An inactive session expires after four hours (`GAME_TTL_MS`).
- Starting a different game kind does not end or replace another kind's active session.
- Active question payloads never include the correct option, explanation, or memory pair mapping.

## Millionaire

The existing Millionaire rules are unchanged:

- Game questions are served easiest to hardest.
- A correct answer advances the ladder; an incorrect answer ends the run.
- 50:50 and ask-the-audience lifelines are available once each.
- The result includes the final score, percentage, and answer review.

## Speed Round

- Uses the lesson's game questions in their stored order.
- Each question has a 15-second server-owned deadline.
- A correct answer earns 100 base points plus up to 100 speed bonus points based on the time remaining.
- A wrong answer earns no points but advances to the next question.
- A missed deadline ends the round. A late answer is not recorded.
- The maximum score is `questionCount × 200`; percentage is `round(score / maxScore × 100)`.
- The client displays a countdown but calls the server state endpoint when the timer reaches zero; the server decides whether the round has ended.

## Survival

- Uses a shuffled ordering of the lesson's game questions, stored with the attempt.
- The student starts with three lives, zero score, and zero streak.
- A correct answer adds one point and one streak; the best streak is retained.
- A wrong answer costs one life, resets the current streak, and advances to the next question.
- The run ends at zero lives, or completes when the question bank is exhausted.
- The maximum score is the number of questions.
- There are no lifelines.

## Memory Match

- Uses four to eight study cards, producing eight to sixteen tiles.
- Each card contributes one prompt tile and one answer tile; tile order is shuffled.
- Tile identifiers are random and the tile-to-card mapping stays on the server.
- A turn selects two distinct, unmatched tiles and counts one move.
- The server decides whether the pair matches. Matched tiles stay face-up and cannot be selected again.
- The board completes when every pair is matched. The result records pairs, moves, elapsed time, and a practice marker.
- Memory Match is a practice activity: it does not count as a pass/fail assessment and is excluded from graded averages, pass rates, score distributions, and per-student averages.
- Switching locale changes tile text without changing the board, matched tiles, or move count.

## Results and export

The lesson results dashboard shows questionnaire and game attempts separately, a per-game-kind breakdown, and a separate Memory Match practice count. Memory Match attempts remain visible in the attempt list and CSV, but are not included in graded aggregates.

CSV exports include `game_kind` and `practice` columns in addition to the existing name, school, mode, score, percentage, pass, duration, and completion columns.

## API

- `POST /api/s/[token]/lessons/[lessonId]/game/start` — accepts `kind` (omitted means `MILLIONAIRE`).
- `POST /api/s/[token]/lessons/[lessonId]/game/answer` — dispatches on the stored attempt kind for question modes.
- `POST /api/s/[token]/lessons/[lessonId]/game/lifeline` — Millionaire only.
- `POST /api/s/[token]/lessons/[lessonId]/game/flip` — Memory Match only.
- `GET /api/s/[token]/lessons/[lessonId]/game/state?attemptId=...` — returns the public state and enforces Speed Round deadlines.

All endpoints require the student session and the share link that grants access to the lesson.
