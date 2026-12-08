# student-experience Specification

## Purpose

Give students a frictionless, account-free way to reach a lesson through a share link, identify themselves by name, and move between the lesson's learning modes.

## Requirements

### Requirement: Share link generation

The system SHALL let the teacher create a share link for a class or for a single lesson using an unguessable token of at least 128 bits of entropy.

#### Scenario: Create a lesson link

- **WHEN** the teacher requests a share link for a lesson
- **THEN** the system returns a URL containing a new unguessable token and stores it against that lesson

#### Scenario: Class link

- **WHEN** the teacher shares a class link
- **THEN** the student sees the class's published lessons and can open any of them

### Requirement: Share link revocation and expiry

The system SHALL let the teacher revoke a share link immediately and SHALL support an optional expiry date.

#### Scenario: Revoked link

- **WHEN** a student opens a revoked token
- **THEN** the system denies access with a friendly message and exposes no lesson content

#### Scenario: Expired link

- **WHEN** a student opens a token past its expiry date
- **THEN** the system denies access and indicates that the link has expired

### Requirement: Copy an existing share link

The system SHALL let an authenticated teacher copy the student URL of an existing share link from the class or lesson share-link list, without creating a new link or changing the link's token.

#### Scenario: Copy an active link

- **WHEN** the teacher views an active share link in the share-link list and chooses to copy it
- **THEN** the student URL for that same link is placed on the clipboard and the link remains valid

#### Scenario: Reload preserves copyability

- **WHEN** the teacher reloads the class or lesson admin page after creating a link
- **THEN** the existing link still offers copy and yields the same student URL

#### Scenario: Revoked or expired link

- **WHEN** a share link has been revoked or is past its expiry date
- **THEN** the system does not offer a working copy action for that link

#### Scenario: Link created before token retention

- **WHEN** the teacher views a share link whose URL is not recoverable
- **THEN** the system indicates that the URL is unavailable instead of copying an invalid link, and the teacher can still create a new link

### Requirement: Share link token confidentiality

The system SHALL expose a share link's raw token only to an authenticated teacher and SHALL continue to resolve student access by the token hash.

#### Scenario: Unauthenticated token access

- **WHEN** an unauthenticated request attempts to retrieve a share link's token
- **THEN** the system denies the request and returns no token

#### Scenario: Student access unchanged

- **WHEN** a student opens the copied URL
- **THEN** the system resolves the same share link and enforces its existing expiry and revocation rules

### Requirement: Name-only student entry

The system SHALL require a display name before a student starts a lesson, SHALL NOT require an account, email, or password, and SHALL offer optional student account creation and login on the student entry screen.

#### Scenario: Enter a name

- **WHEN** a student opens a valid share link and submits a non-empty name
- **THEN** the system stores the name for that student's session and opens the lesson

#### Scenario: Empty name rejected

- **WHEN** the student submits a blank name
- **THEN** the system asks for a name and does not start the lesson

#### Scenario: Returning student

- **WHEN** the same browser revisits the same lesson link, including after the student session has expired or been cleared
- **THEN** the previously entered name is offered from browser-local storage and can be confirmed or changed

#### Scenario: Account actions offered

- **WHEN** the student entry form is shown
- **THEN** the student can choose to create a new account or log in with an existing Student ID and PIN

#### Scenario: Account not required

- **WHEN** a student does not create or log into an account
- **THEN** the school, name, and start controls remain available and the lesson can still be opened as a guest

### Requirement: School at student entry

The system SHALL require a non-empty school name before a student starts a lesson, SHALL present the school field directly above the display-name field, and SHALL remember the submitted school for return visits.

#### Scenario: Enter a school and name

- **WHEN** a student opens a valid share link and submits a non-empty school and name
- **THEN** the system stores both for the student's session and opens the lesson

#### Scenario: School field placement

- **WHEN** the student entry form is shown
- **THEN** the school text field appears directly above the display-name field

#### Scenario: Empty school rejected

- **WHEN** the student submits a blank school
- **THEN** the system asks for a school and does not start the lesson

#### Scenario: Oversized school rejected

- **WHEN** the student submits a school longer than 120 characters
- **THEN** the system rejects the submission and asks for a school of up to 120 characters

#### Scenario: Returning student

- **WHEN** the same browser revisits the share link, including after the student session has expired or been cleared
- **THEN** the previously entered school is offered from browser-local storage and can be confirmed or changed

### Requirement: Remembered student identity

The system SHALL store the student's submitted school and name in the browser's localStorage, SHALL prefill both entry fields from that stored identity on later visits, and SHALL clear the stored identity when the student chooses "Change name".

#### Scenario: Save identity after entry

- **WHEN** a student submits a valid school and name and the lesson opens
- **THEN** the system saves both values in localStorage for later visits

#### Scenario: Prefill on a later visit

- **WHEN** the entry form is shown and localStorage contains a previously saved school and name
- **THEN** both fields are prefilled with those values and can be confirmed or changed before starting the lesson

#### Scenario: Prefill survives session expiry

- **WHEN** the student session has expired or been cleared but localStorage still contains the saved school and name
- **THEN** returning to the share link still prefills both entry fields

#### Scenario: Change name forgets the identity

- **WHEN** the student chooses "Change name"
- **THEN** the student session ends and the saved school and name are removed from localStorage, so the next entry starts empty

#### Scenario: Browser storage unavailable

- **WHEN** localStorage cannot be read or written because of browser privacy settings, quota, or a security error
- **THEN** the entry form remains usable, the lesson can still start, and the student is not shown a storage error

#### Scenario: Invalid stored identity

- **WHEN** localStorage contains malformed or incomplete identity data
- **THEN** the system ignores those stored values and shows the entry form without them

### Requirement: Student identity in the lesson header

The system SHALL display the student's school and display name in the lesson header for the whole lesson.

#### Scenario: Identity shown after entry

- **WHEN** a lesson opens after the student submits a valid school and name
- **THEN** the lesson header shows both the school and the student's name

#### Scenario: Identity stays visible across tabs

- **WHEN** the student switches between lesson tabs
- **THEN** the school and name remain visible in the lesson header

#### Scenario: Long identity values on a phone

- **WHEN** the school or name is at its maximum allowed length on a narrow screen
- **THEN** the lesson header displays both values without causing horizontal scrolling

### Requirement: Lesson tabs

The system SHALL present the lesson as tabs for Summary, the source PDF, Cards, Resources, Game, Questionnaire, and Rubric in that order, SHALL select the Summary tab when the lesson opens and a summary is available, SHALL otherwise select the first available tab, and SHALL show only modes that have a summary, published content, at least one approved resource, a retrievable source document, or assessable quiz or game content for the fixed Rubric tab. The Game tab SHALL be offered when the lesson has at least one game question or at least four study cards.

#### Scenario: Available modes

- **WHEN** a published lesson has a summary, cards, approved resources, game, and questionnaire content
- **THEN** the Summary, PDF, Cards, Resources, Game, Questionnaire, and Rubric tabs are usable and no separate Video tab is offered

#### Scenario: Resources follow Cards

- **WHEN** a lesson offers both Cards and Resources tabs
- **THEN** the Resources tab appears immediately after Cards and before Game, and opening it shows the approved resources

#### Scenario: No approved resources

- **WHEN** a lesson has only suggested or dismissed resources, or no resources at all
- **THEN** the Resources tab is not offered

#### Scenario: Summary opens first

- **WHEN** a student opens a READY lesson whose summary and source document are available
- **THEN** the Summary tab is the first tab in the tab list and is the initially selected tab, with the PDF tab immediately after it

#### Scenario: PDF opens first

- **WHEN** a student opens a READY lesson that has no summary and its source document is available
- **THEN** the Summary tab is not offered and the PDF tab is the first tab in the tab list and is the initially selected tab

#### Scenario: Lesson without source material

- **WHEN** a student opens a READY lesson whose source document cannot be retrieved
- **THEN** the PDF tab is not offered and the first available tab, including Summary when a summary exists, is selected instead

#### Scenario: Direct tab link

- **WHEN** a student opens a URL that targets a specific tab, including the Summary tab, the Resources tab, or the Rubric tab
- **THEN** that tab opens after name entry without returning to the first tab

#### Scenario: Rubric follows Questionnaire

- **WHEN** a lesson offers both Questionnaire and Rubric tabs
- **THEN** the Rubric tab appears immediately after Questionnaire

#### Scenario: No rubric

- **WHEN** a lesson has no questionnaire items and no game content
- **THEN** the Rubric tab is not offered

#### Scenario: Rubric without questionnaire

- **WHEN** a lesson offers the Game tab but no questionnaire content
- **THEN** the Rubric tab is still offered and appears after the last available content tab

#### Scenario: Fixed rubric content

- **WHEN** the Rubric tab is offered
- **THEN** it shows the fixed bilingual self-assessment rubric and does not depend on stored per-lesson rubric data

#### Scenario: Cards-only game tab

- **WHEN** a READY lesson has at least four study cards but no game questions
- **THEN** the Game tab is offered and opens Memory Match

#### Scenario: Game mode direct link

- **WHEN** a student opens a URL that targets the Game tab with an available game mode
- **THEN** the Game tab opens with that mode selected after name entry

### Requirement: Class link lesson summaries

The system SHALL show a short preview of a lesson's summary under its title in a class share-link lesson list when the lesson is READY and has a summary, using the student's selected locale, and SHALL omit the preview for lessons without a summary.

#### Scenario: Preview shown in the class list

- **WHEN** a student opens a class share link and its published lessons have summaries
- **THEN** each lesson row shows a short summary preview below the lesson title

#### Scenario: Preview is shortened

- **WHEN** a lesson summary is longer than the preview limit
- **THEN** the class list shows a truncated excerpt of at most 240 characters while the lesson page keeps the full summary

#### Scenario: Lesson without a summary

- **WHEN** a published lesson in the class list has no summary
- **THEN** its row still lists the lesson and shows no summary preview

#### Scenario: Preview follows the interface locale

- **WHEN** the student switches between Greek and English on the class page
- **THEN** the previews use the selected locale and fall back to the lesson's primary language when that variant is unavailable

### Requirement: Locale selection and persistence

The system SHALL let students switch between Greek and English and SHALL persist the choice across tabs and return visits.

#### Scenario: Locale carried across tabs

- **WHEN** a student selects English on the cards tab and opens the questionnaire
- **THEN** the questionnaire appears in English

#### Scenario: Locale preference remembered

- **WHEN** the student returns to the same share link in the same browser
- **THEN** the previously selected locale is restored

### Requirement: Mobile and low-friction access

The system SHALL render the student experience responsively for phones and tablets and SHALL require no installation or app store download.

#### Scenario: Phone layout

- **WHEN** a student opens a lesson on a narrow screen
- **THEN** tabs, cards, game controls, and questionnaire items remain usable without horizontal scrolling

### Requirement: Home-screen access number entry

The system SHALL let a student enter a 9-digit lesson access number on the public home screen and SHALL redirect to that lesson's student entry screen when the number resolves.

#### Scenario: Enter a valid number

- **WHEN** a student types a 9-digit number that belongs to a lesson and submits it
- **THEN** the browser navigates to that lesson's student entry screen

#### Scenario: Invalid input is rejected before lookup

- **WHEN** the student submits a value that is empty or not exactly 9 digits
- **THEN** the system asks for a 9-digit number and performs no lookup

#### Scenario: Unknown number

- **WHEN** the student submits 9 digits that no lesson owns
- **THEN** the home screen shows a not-found message and stays on the home screen

#### Scenario: Number entry in either locale

- **WHEN** the home screen is shown in Greek or English
- **THEN** the number field, submit control, and result messages appear in that locale

### Requirement: Numeric student URL

The system SHALL accept a lesson access number anywhere the student share-link token is accepted for a lesson, so a numeric URL such as `/<locale>/s/<9 digits>` opens the same student entry flow as a lesson share link.

#### Scenario: Open a numeric URL

- **WHEN** a student opens `/<locale>/s/<9 digits>` for a valid number
- **THEN** the name and school entry screen is shown for that lesson

#### Scenario: Continue to the lesson

- **WHEN** the student submits a valid school and name from a numeric URL
- **THEN** the lesson opens on its PDF tab, or its first available content tab, and the lesson's own tabs and content are available

#### Scenario: Numeric URL for an unknown number

- **WHEN** a student opens a numeric URL whose number no lesson owns
- **THEN** the system shows the invalid-number message and no lesson content or class list

#### Scenario: Existing share links unaffected

- **WHEN** a student opens a class or lesson share URL that uses a token
- **THEN** the existing token behavior, including expiry and revocation, is unchanged

### Requirement: Access-code student identity flow

The system SHALL apply the existing name and school requirements, return-visit memory, and student session behavior to lessons opened by access number.

#### Scenario: Name and school required

- **WHEN** a student reaches a lesson through its number without an existing session for that number
- **THEN** the student must submit a non-empty school and name before the lesson opens

#### Scenario: Returning student

- **WHEN** the same browser revisits the same numeric lesson URL
- **THEN** the previously entered school and name are offered and the lesson opens without re-entry when the session is still valid

#### Scenario: Session is scoped to the number

- **WHEN** a student with a session for one number opens a different number
- **THEN** the system asks for a name and school again instead of reusing the other lesson's access

### Requirement: Access-number lockout feedback

The system SHALL tell the student when access-number lookups are temporarily blocked and SHALL prevent further submissions until the 30-second lockout ends.

#### Scenario: Lockout message

- **WHEN** the student reaches the failed-lookup limit
- **THEN** the system shows a message that too many attempts were made and that a 30-second wait is required

#### Scenario: Submission disabled during lockout

- **WHEN** the lockout is active
- **THEN** the home-screen number form does not submit further lookups and indicates when it can be used again

#### Scenario: Lockout ends

- **WHEN** the 30-second lockout has elapsed
- **THEN** the form accepts a number again without requiring a page reload

### Requirement: Student account entry actions

The system SHALL present create-account and login actions on the student entry screen, SHALL complete account creation or login without leaving the entry flow, and SHALL start the lesson with the account's stored school and name.

#### Scenario: Create account succeeds

- **WHEN** a student chooses create account and submits a valid school and name
- **THEN** the system shows the issued Student ID and PIN, signs the student in, and lets the student continue to the lesson

#### Scenario: Login succeeds

- **WHEN** a student logs in with a valid Student ID and PIN
- **THEN** the system fills the school and name from the account and opens the lesson

#### Scenario: Login failure stays on entry

- **WHEN** a student submits invalid login credentials
- **THEN** the system shows an error on the entry screen and does not start the lesson

#### Scenario: Account identity shown

- **WHEN** a student is signed in to a student account while on the entry screen or in the lesson
- **THEN** the system shows the student's name and Student ID and keeps the school visible

#### Scenario: Sign out of the account

- **WHEN** the signed-in student chooses to sign out
- **THEN** the student account session ends and the entry flow returns to guest name-and-school entry without deleting the account

#### Scenario: Codes cannot be recovered after leaving

- **WHEN** the student leaves the account-creation confirmation without recording the PIN
- **THEN** the system does not display the PIN again on later visits
