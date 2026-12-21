# data-backup Specification

## Purpose

Gives users full ownership of their data: they can save an encrypted copy, restore it on the same or another device, and permanently erase everything Hinay has stored, with no account and no server involved.

## Requirements

### Requirement: Encrypted backup export
The user SHALL be able to export all of their Hinay data as a single backup file protected by a passphrase of their choosing. The file contents SHALL be unreadable without the passphrase.

#### Scenario: Exporting a backup
- **WHEN** the user chooses to create a backup and enters and confirms a passphrase
- **THEN** a single backup file containing all user data is saved or shared through the device's standard file or share mechanism

#### Scenario: Contents are protected
- **WHEN** the backup file is opened in a text editor
- **THEN** no user data such as settings values, names or measurements is readable

### Requirement: Passphrase rules and warning
The backup passphrase SHALL be at least 8 characters and entered twice. Before export the application SHALL state that the passphrase cannot be recovered and that a forgotten passphrase makes the backup unusable.

#### Scenario: Mismatched passphrase
- **WHEN** the two passphrase entries differ
- **THEN** the export does not proceed and the user is told the entries do not match

#### Scenario: Too short
- **WHEN** the passphrase has fewer than 8 characters
- **THEN** the export does not proceed and the minimum length is explained

### Requirement: Backup file identification
Each backup file SHALL identify itself as a Hinay backup and record its format version and creation date outside the encrypted content, without revealing any user data.

#### Scenario: Non-Hinay file selected for restore
- **WHEN** the user selects a file that is not a Hinay backup
- **THEN** the application reports that the file is not a Hinay backup and makes no changes

### Requirement: Restore from backup
The user SHALL be able to restore a backup file. Restoring SHALL replace all current Hinay data with the backup's data, only after the user confirms the replacement and enters the correct passphrase.

#### Scenario: Successful restore
- **WHEN** the user selects a valid backup, confirms replacement and enters the correct passphrase
- **THEN** all data from the backup is available and the previous data is replaced

#### Scenario: Wrong passphrase
- **WHEN** the user enters an incorrect passphrase
- **THEN** the application reports that the passphrase is incorrect or the file is damaged, and the current data is unchanged

#### Scenario: Backup from an older version
- **WHEN** the user restores a backup created by an older application version
- **THEN** the data is migrated to the current schema as part of the restore

### Requirement: Restore is all-or-nothing
A restore SHALL either complete fully or leave the existing data exactly as it was. A partially applied restore SHALL NOT be possible.

#### Scenario: Interrupted restore
- **WHEN** a restore fails partway, for example because a record fails validation
- **THEN** the existing data is unchanged and the user is told the restore did not complete

### Requirement: Backup status visibility
Settings SHALL show the date of the last successful backup export, or state that no backup has been made.

#### Scenario: No backup yet
- **WHEN** the user opens backup settings before ever exporting
- **THEN** the screen states that no backup has been made and offers to create one

### Requirement: Delete all data
The user SHALL be able to permanently delete all Hinay data stored on the device. The action SHALL require an explicit confirmation that names its consequence, and SHALL offer to create a backup first.

#### Scenario: Confirmed deletion
- **WHEN** the user confirms deletion of all data
- **THEN** every stored record, setting, cached user file and backup-status entry is removed and the application returns to the first-launch welcome screen

#### Scenario: Cancelled deletion
- **WHEN** the user opens the delete-all-data confirmation and cancels
- **THEN** no data is changed
