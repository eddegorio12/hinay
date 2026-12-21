# local-storage Specification

## Purpose

Keeps every piece of a user's personal data on their own device, safely across application updates, and tells the user honestly how secure that storage is so they know when to make a backup.

## Requirements

### Requirement: On-device storage only
All user data, including settings, profile answers and later plans and logs, SHALL be stored only on the user's device. The application SHALL NOT transmit personal data to any server, analytics service or third party.

#### Scenario: Network traffic contains no personal data
- **WHEN** the user changes settings and enters data while network requests are monitored
- **THEN** no request leaves the device carrying user data, and the only requests are for the application's own static files

### Requirement: Data survives restarts and updates
User data SHALL remain intact after closing the application, restarting the device and installing a new version of the application.

#### Scenario: Restart
- **WHEN** the user changes the theme to light, closes the application and opens it again
- **THEN** the light theme is still active

#### Scenario: Application update
- **WHEN** a new application version that changes the storage structure is installed over an older version holding user data
- **THEN** all existing user data is available in the new version

### Requirement: Versioned schema with forward migrations
Stored data SHALL carry a schema version. When the application opens data with an older version, it SHALL migrate the data to the current version before use, and SHALL NOT modify the data if the migration fails.

#### Scenario: Successful migration
- **WHEN** data at schema version 1 is opened by an application expecting version 2
- **THEN** the data is converted to version 2 and the application opens normally

#### Scenario: Failed migration
- **WHEN** a migration step fails
- **THEN** the original data is left unchanged, the application shows an error explaining that the data could not be upgraded, and it offers to export a backup of the unmigrated data

### Requirement: Newer data is not overwritten by older application versions
If stored data has a schema version newer than the running application supports, the application SHALL NOT read or write it, and SHALL ask the user to update the application.

#### Scenario: Older cached version opened
- **WHEN** an older cached copy of the application opens data written by a newer version
- **THEN** the application shows an update message and leaves the data unchanged

### Requirement: Persistent storage request
The application SHALL ask the browser to make its storage persistent, so that the data is not cleared automatically when the device runs low on space. It SHALL record whether persistence was granted.

#### Scenario: Persistence granted
- **WHEN** the browser grants persistent storage
- **THEN** settings shows that storage is protected from automatic clearing

#### Scenario: Persistence not granted
- **WHEN** the browser denies or does not support persistent storage
- **THEN** settings states that the browser may clear data and recommends installing the application and making regular backups

### Requirement: Storage unavailable handling
If on-device storage cannot be opened, for example in a restricted private-browsing mode, the application SHALL inform the user that their data cannot be saved on this device and SHALL NOT silently discard their input.

#### Scenario: Storage blocked
- **WHEN** the application starts in a browser mode where on-device storage is unavailable
- **THEN** a notice explains that changes will not be saved and suggests using a normal browser window

### Requirement: Validated stored data
Data read from storage SHALL be validated against its expected structure before use. Invalid records SHALL be reported and skipped without crashing the application.

#### Scenario: Corrupted record
- **WHEN** one stored settings record is malformed
- **THEN** the application uses default values for that record, keeps all other data, and logs the problem locally without sending it anywhere
