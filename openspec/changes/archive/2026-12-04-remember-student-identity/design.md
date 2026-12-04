# Design

## Context

See `proposal.md` — Why.

Current student flow:

- The share landing page (`src/app/[locale]/s/[token]/page.tsx`) is a server component. It reads the signed `student_session` cookie plus two plain httpOnly cookies, `student_name` and `student_school`, and passes their values as defaults to `NameEntryForm`.
- `NameEntryForm` is a client component that posts school and name to `/api/s/[token]/session`. The session route sets the signed session cookie and both plain name/school cookies.
- `LessonTabs` receives only `studentName` and renders "Welcome, {name}". The school is not shown after entry.
- "Change name" calls `DELETE /api/s/[token]/session` and refreshes. The route clears all three cookies.
- `localStorage` is already used for theme (`lessonlab-theme`) and mute (`lessonlab:muted`) preferences, so a same-origin browser-storage pattern exists.

Constraints:

- `localStorage` is client-only and unavailable during server rendering. The lesson header can still show identity from the signed session, which is required for lesson access.
- The server must keep validating and normalizing school and name. Client storage must never be trusted as authorization or identity data.
- Existing student sessions must keep working after deployment.

## Goals / Non-Goals

**Goals:**

- Remember school and name across visits on the same browser using `localStorage` only.
- Prefill the entry form without blocking or flashing an error when storage is unavailable.
- Show both school and name in the lesson header for the whole lesson.
- Make "Change name" the explicit forget action for the browser-stored identity.

**Non-Goals:**

- Syncing identity across devices or browsers.
- Remembering the identity for server-side rendering before hydration.
- Changing the signed student session, result attribution, or attempt data model.
- Adding a separate profile or account system.

## Decisions

### One versioned-by-shape localStorage record

Store both values in one JSON record under `lessonlab:student-identity`:

```json
{ "name": "Maria Papadopoulou", "school": "1st Gymnasium of Athens" }
```

A single key keeps the pair atomic: there is no state where a stale school is paired with a newer name. A small helper module (`src/lib/student-identity.ts`) owns `readStudentIdentity`, `writeStudentIdentity`, and `clearStudentIdentity`. Reads parse and validate the record, normalize the strings with the existing name helpers, and return `null` for missing, malformed, empty, or oversized values. Writes store the server-normalized values returned by the session route.

Alternatives: two keys (`student-name`, `student-school`) make partial writes possible; `sessionStorage` does not survive a browser restart; cookies were explicitly rejected. A timestamp/TTL was not added because the request asks to keep the values until the student changes their name.

### Prefill on mount, with server-rendered session values as fallback

`NameEntryForm` keeps its current `defaultName`/`defaultSchool` props. On mount, a `useEffect` reads the localStorage identity and replaces either field when a valid record exists. This avoids a hydration mismatch: the server renders the session fallback (or empty values), and localStorage takes over immediately after hydration.

A lazy `useState` initializer would read localStorage during the first client render and produce different markup from the server. Starting the read after mount is the smallest correct option. If storage is blocked, the catch path leaves the form exactly as server-rendered.

After a successful POST, the form writes the normalized `name` and `school` from the JSON response to localStorage before calling `router.refresh()`. If the response body is unusable, it falls back to the submitted (trimmed) values. Write errors are swallowed.

### Display identity from the signed session, not localStorage

The lesson page already has `session.school` and `session.name`. It passes `studentSchool` to `LessonTabs`, which renders a compact identity line under the lesson title:

```
{studentSchool} · Welcome, {studentName}
```

The school is omitted if absent. The header uses the signed session so localStorage tampering cannot change the displayed identity, and server-rendered content is available immediately. The identity line wraps and has no fixed width so a 120-character school plus an 80-character name cannot create horizontal overflow on a phone.

Alternative: read localStorage in the header. That would require a client-only render, duplicate the session source of truth, and allow a modified browser store to spoof the displayed identity.

### Clear localStorage in the Change name action

`LessonTabs.changeName()` calls `clearStudentIdentity()` before `DELETE /api/s/[token]/session`, then refreshes. Clearing before the request guarantees the forget action even if the network request fails; if the session remains, the next page load still identifies the student from the signed session. After a successful delete the student returns to the entry form with empty fields.

The session route also expires the legacy `student_name` and `student_school` cookies on both POST and DELETE, so existing browsers do not retain unused PII cookies for up to a year.

### Remove the name/school cookies from session handling

`src/server/auth/student.ts` no longer exports readers or cookie options for name/school. The session route stops setting them and keeps the `student_session` cookie unchanged. The share landing page no longer reads them and passes `session?.name` / `session?.school` only as fallbacks. Legacy cookie names remain in the route solely as constants for issuing `maxAge: 0` cleanup cookies.

## Risks / Trade-offs

- **Shared-device identity inheritance** → A student who does not use "Change name" leaves their name and school prefilled for the next student on that browser. This is inherent to the requested behavior. The header always shows the active session identity, and "Change name" is the documented clear path; the entry screen labels the fields so the next student can correct them.
- **PII persists indefinitely in localStorage** → Names and schools are not secrets, but they are personally identifying. There is no automatic expiry because the request asks for durable convenience; "Change name" removes the record. The app's existing docs can state this retention behavior.
- **Storage blocked or full** → Reads and writes are wrapped in `try/catch`; the form falls back to the session/default values and lesson entry still works.
- **Hydration flash** → The form may briefly render session/empty values before the localStorage read replaces them. This is limited to the entry screen and is preferable to a hydration mismatch or hiding the form until JavaScript runs.
- **First visit after deployment** → Students whose only memory was the old cookies must enter their details once more after their session expires. The session itself remains valid. Legacy cookies are expired on the next POST/DELETE.
- **localStorage tampering** → Only the form prefill and the stored school/name display would be affected on the entry screen; the server validates every submission, and the lesson header uses the signed session.

## Migration Plan

1. Deploy the client helper, form prefill/save, header display, and Change name clearing.
2. Deploy the session route change: stop writing name/school cookies, expire legacy ones on POST and DELETE, keep the session response payload.
3. No database migration is required. Existing signed sessions continue to work.
4. Rollback: revert the code. Existing localStorage records are ignored by the old code; the legacy cookies resume on the next session write. No data cleanup is required.
