# Spec Delta

## MODIFIED Requirements

### Requirement: Share link revocation and expiry

The system SHALL let the teacher revoke a share link immediately after confirmation through the in-app confirmation dialog and SHALL support an optional expiry date.

#### Scenario: Revocation is confirmed first

- **WHEN** the teacher activates revoke for a share link
- **THEN** the dialog states that students using that link will lose access before any revocation request is sent

#### Scenario: Revocation cancelled

- **WHEN** the teacher dismisses the revocation dialog
- **THEN** the share link remains active and unchanged

#### Scenario: Revoked link

- **WHEN** a student opens a revoked token
- **THEN** the system denies access with a friendly message and exposes no lesson content

#### Scenario: Expired link

- **WHEN** a student opens a token past its expiry date
- **THEN** the system denies access and indicates that the link has expired
