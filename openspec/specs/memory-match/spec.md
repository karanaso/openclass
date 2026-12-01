# memory-match Specification

## Purpose

Add a low-pressure card-pair practice game that reuses the lesson's bilingual study cards and records completion without treating it as a graded assessment.

## Requirements

### Requirement: Memory Match start

The system SHALL start a Memory Match session from between four and eight of the lesson's study cards, pair each card's prompt side with its answer side, shuffle the resulting tiles, and return the tile text without revealing which tiles belong together.

#### Scenario: Start a Memory Match

- **WHEN** a student selects Memory Match for a lesson with at least four study cards
- **THEN** the system creates a Memory Match attempt and shows a shuffled grid of prompt and answer tiles, the pair count, zero moves, and the elapsed time

#### Scenario: Large card bank

- **WHEN** the lesson has more than eight study cards
- **THEN** the game uses at most eight cards and therefore at most sixteen tiles

#### Scenario: Too few cards

- **WHEN** the lesson has fewer than four study cards
- **THEN** the system creates no attempt and does not offer Memory Match

#### Scenario: Pair identity stays on the server

- **WHEN** the client receives the active Memory Match board
- **THEN** each tile has an identifier and localized text but no card identifier or pairing hint

### Requirement: Server-validated tile pairs

The system SHALL validate every Memory Match turn as two distinct, unmatched tiles belonging to the current attempt, SHALL count one move for the turn, and SHALL decide whether the tiles match from the server-held card mapping.

#### Scenario: Matching pair

- **WHEN** the student selects a prompt tile and the answer tile from the same card
- **THEN** the server marks both tiles matched, increments the move count, and reports the match

#### Scenario: Non-matching pair

- **WHEN** the student selects two tiles from different cards
- **THEN** the server increments the move count, reports the mismatch, and leaves both tiles unmatched

#### Scenario: Invalid tile selection

- **WHEN** a turn contains the same tile twice, an already matched tile, or a tile outside the attempt's board
- **THEN** the server rejects the turn without changing the board or move count

#### Scenario: Client cannot declare a match

- **WHEN** the client sends a match result or pair identifier of its own
- **THEN** the server ignores it and determines the match from its stored mapping

### Requirement: Memory Match completion

The system SHALL complete a Memory Match session when every selected pair has been matched and SHALL record the pair count, moves, duration, and completion state as a practice activity.

#### Scenario: All pairs matched

- **WHEN** the student matches the final pair
- **THEN** the session completes with the total pair count, final move count, elapsed time, and a practice completion record

#### Scenario: Completed board cannot continue

- **WHEN** the student sends another turn after completing the board
- **THEN** the system rejects the turn and leaves the completed result unchanged

#### Scenario: Practice is not graded

- **WHEN** a Memory Match completion is stored
- **THEN** it is identified as a practice activity and is not assigned a pass or fail result for assessment aggregates

### Requirement: Memory Match resume

The system SHALL restore an active Memory Match session after a reload with the same selected cards, shuffled tile order, matched tiles, move count, and elapsed time.

#### Scenario: Reload mid-board

- **WHEN** the student reloads during an active Memory Match
- **THEN** the same board, matched tiles, and move count are restored

#### Scenario: Matched tiles remain matched

- **WHEN** the restored board is shown
- **THEN** previously matched tiles are marked matched and cannot be selected again

#### Scenario: Abandoned board expires

- **WHEN** the student returns after the game session expiry period
- **THEN** the old board cannot continue and the student is offered a new Memory Match

### Requirement: Memory Match replay

The system SHALL let the student start a new Memory Match after completing or abandoning one, using a newly shuffled board and leaving the previous attempt stored.

#### Scenario: Replay

- **WHEN** the student chooses to play again after a completed Memory Match
- **THEN** the system creates a new attempt with a newly shuffled board and zero moves

#### Scenario: Previous result preserved

- **WHEN** a new Memory Match attempt is created
- **THEN** the completed or ended previous attempt remains available to results consumers

### Requirement: Memory Match localization

The system SHALL render tile text in the student's selected locale using the lesson's card translations and SHALL preserve the board when the student switches locale.

#### Scenario: Localized tiles

- **WHEN** the lesson has English and Greek card variants and the student selects English
- **THEN** prompt and answer tiles use the English text

#### Scenario: Locale switch during a board

- **WHEN** the student switches locale while a Memory Match board is active
- **THEN** the tile text updates to the selected locale without changing matched tiles, moves, or tile positions

#### Scenario: Missing content variant

- **WHEN** a card lacks the selected locale variant
- **THEN** the game uses the lesson's primary-locale text and the interface indicates the fallback
