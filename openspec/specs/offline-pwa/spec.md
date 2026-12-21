# offline-pwa Specification

## Purpose

Makes Hinay installable on Android, iPhone and desktop and fully usable without a network connection, which is essential for users with prepaid mobile data, unreliable connectivity or power interruptions.

## Requirements

### Requirement: Installable application
The application SHALL meet the installability criteria of current Chromium-based browsers and SHALL provide the metadata Safari on iOS uses for adding to the home screen, including name, icons, theme color and a standalone display mode.

#### Scenario: Install on Android
- **WHEN** a user visits the application in Chrome on Android
- **THEN** the browser offers to install it, and the installed application opens in its own window with the Hinay name and icon

#### Scenario: Add to home screen on iPhone
- **WHEN** a user adds the application to the home screen from Safari on iOS
- **THEN** it launches full-screen with the Hinay icon and name

### Requirement: Install guidance
The application SHALL offer installation guidance at a non-intrusive moment and from settings, explaining that installing helps protect on-device data. It SHALL not show the prompt again for at least 30 days after the user dismisses it.

#### Scenario: Dismissing install guidance
- **WHEN** the user dismisses the installation suggestion
- **THEN** the suggestion is not shown again for at least 30 days, and installation guidance remains available in settings

### Requirement: Offline launch
After one successful visit, the application SHALL launch and all foundation screens SHALL work with no network connection.

#### Scenario: Launch in airplane mode
- **WHEN** a user who has visited once opens the application with the device in airplane mode
- **THEN** the application loads and every primary section, settings, backup and delete-data screen works

### Requirement: Offline status indication
The application SHALL indicate when the device is offline only where it affects what the user can do, and SHALL NOT block use of offline-capable features.

#### Scenario: Going offline
- **WHEN** the connection is lost while the user is using the application
- **THEN** the user can continue working and no error dialog is shown

### Requirement: User-controlled updates
When a new application version is available, the application SHALL inform the user and apply the update only when the user accepts or on the next full launch. It SHALL NOT reload the application while the user is in the middle of a task.

#### Scenario: Update available
- **WHEN** a new version has been downloaded in the background
- **THEN** a non-blocking message offers to update now, and choosing it reloads into the new version with user data intact

#### Scenario: Update postponed
- **WHEN** the user ignores the update message
- **THEN** the current session continues unchanged and the new version is used on the next launch

### Requirement: Lightweight first load
The application SHALL become usable within 4 seconds on first visit over a simulated slow 4G connection on a mid-range mobile device profile, and later launches SHALL not require downloading the application again.

#### Scenario: First visit on a slow connection
- **WHEN** the application is loaded for the first time under a slow 4G and 4x CPU slowdown profile
- **THEN** the Today screen or welcome screen is interactive within 4 seconds

#### Scenario: Repeat visit
- **WHEN** the application is opened again after a successful first visit
- **THEN** application files are served from the device and no application file is downloaded unless an update exists

### Requirement: No third-party requests
The application SHALL NOT load scripts, fonts, styles or images from third-party origins at runtime. All assets SHALL be served from the application's own origin.

#### Scenario: Asset origin check
- **WHEN** network requests are recorded during first load
- **THEN** every request targets the application's own origin
