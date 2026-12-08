# Student accounts

Student accounts are optional. Guest entry by school and name still works unchanged, and every lesson link and 9-digit lesson code remains usable without an account. An account gives a student a stable, system-wide identity so their attempts can be followed across lessons and looked up by teachers.

## The two codes

When a student creates an account, the app issues two numeric codes:

| Code | Visibility | Purpose |
| --- | --- | --- |
| **Student ID** | Public. Shown when the account is created and on result surfaces. | Identifies the student in results, filtering, CSV exports, and teacher search. It is an 8-digit number and is unique across the whole system. |
| **PIN** | Secret. Shown once, immediately after account creation. | Used with the Student ID to log in. It is a 6-digit number and is stored only as an argon2 hash. |

The Student ID is not a secret. The PIN is. The app never returns the PIN after the creation response, never stores it in `localStorage`, and never includes it in results or directory data. If a student loses the PIN there is no recovery flow; guest entry remains available, but the account cannot be logged into again.

## Creating an account

On the student entry screen (`/el/s/<token>` or a numeric lesson URL), the student can:

1. Enter a school and name, then choose **Create account** and confirm.
2. Record the issued Student ID and PIN from the confirmation panel. The panel warns that the PIN is shown only once.
3. Choose **Continue to lesson**. The account session is already established, so the lesson opens with the account's school and name.

The account stores the school, display name, normalized name for search, the Student ID, the PIN hash, and timestamps. No email address, phone number, or other contact detail is collected.

## Logging in and out

Choose **Log in** on the entry screen, then enter the Student ID and PIN. A successful login restores the account's school and name for that lesson session and links new attempts to the account.

- Failed logins always return the same invalid-credentials message, whether the Student ID or the PIN was wrong.
- Repeated failures are throttled per client IP and per Student ID using the existing `LOGIN_MAX_FAILURES` and `LOGIN_WINDOW_SECONDS` settings. Throttled responses tell the student to wait.
- **Sign out** (the account label for the existing Change name action) ends the student session and clears the remembered identity on that browser. The account itself is not deleted.

A student session is still bound to the share-link token or lesson code that opened it. Logging into an account does not grant access to any other lesson or to the teacher console.

## Remembered identity

The browser stores the school, name, and Student ID in `localStorage` under `lessonlab:student-identity` so the entry form and login form can be prefilled on later visits. The PIN is never stored in the browser.

## Results and teacher search

Attempts created while signed in to an account store a reference to that account. Teacher result surfaces resolve the reference and show the Student ID:

- Lesson results: attempt list and per-student summary.
- Class results: per-student summary.
- CSV exports: a `student_id` column; guest rows leave it blank.
- Results filtering: lesson and class results accept a `studentId` query parameter and filter both the attempt figures and the per-student summary. An unknown ID shows an empty state.

The teacher console includes **Students** (`/el/admin/students`). It searches the classes owned by the signed-in teacher:

- An all-digit query matches the exact Student ID.
- Any other query matches the normalized display name, ignoring case and extra spacing.
- Results show the Student ID when available, name, school, graded attempt count, distinct lesson count, and average, plus links to the relevant class results.
- Guest students appear by name with no Student ID.
- Students who have attempts only in another teacher's classes are never returned.

Memory Match attempts remain practice activities and are excluded from the directory's attempt count and average, matching the results dashboard.

## Related routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/s/[token]/account/create` | `POST` | Create an account and student session; returns the one-time PIN. |
| `/api/s/[token]/account/login` | `POST` | Log in with Student ID and PIN and create a student session. |
| `/api/s/[token]/session` | `POST` / `DELETE` | Existing guest entry and student sign-out. |

Both account routes first resolve the share link or lesson code and reject invalid or revoked access before touching account data.
