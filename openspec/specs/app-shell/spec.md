# app-shell Specification

## Purpose

Gives every user a simple, consistent way to reach Hinay's five primary sections, and defines how the application behaves on first launch and before any plan exists.

## Requirements

### Requirement: Five primary sections
The application SHALL provide exactly five primary sections, labeled Today, Train, Meals, Plan and Progress, reachable from a persistent primary navigation control on every primary screen.

#### Scenario: Navigating between sections
- **WHEN** the user selects Meals in the primary navigation
- **THEN** the Meals section is displayed and Meals is shown as the current section

#### Scenario: Default section
- **WHEN** a returning user opens the application without a specific address
- **THEN** the Today section is displayed

### Requirement: Navigation placement adapts to screen size
The primary navigation SHALL appear as a bottom bar reachable with one thumb on narrow screens, and as a side rail on wide screens, without changing the set or order of sections.

#### Scenario: Phone-sized screen
- **WHEN** the viewport is narrower than 768 CSS pixels
- **THEN** the primary navigation is shown as a bottom bar

#### Scenario: Desktop-sized screen
- **WHEN** the viewport is 1024 CSS pixels wide or wider
- **THEN** the primary navigation is shown as a side rail with the same five sections in the same order

### Requirement: Addressable screens
Each primary section and settings screen SHALL have its own address, so that reloading, using browser back and forward, and opening a shared or bookmarked address show the same screen.

#### Scenario: Reload keeps location
- **WHEN** the user reloads the application while viewing the Plan section
- **THEN** the Plan section is displayed after reload

#### Scenario: Back navigation
- **WHEN** the user moves from Today to Train and then uses the browser or system back action
- **THEN** the Today section is displayed

#### Scenario: Unknown address
- **WHEN** the user opens an address that matches no screen
- **THEN** a not-found screen is shown with a single action that returns to Today

### Requirement: Accessible navigation semantics
The primary navigation SHALL be exposed to assistive technology as navigation, each item SHALL have a visible text label and an accessible name, the current section SHALL be announced as current, and all items SHALL be operable by keyboard.

#### Scenario: Screen reader announces current section
- **WHEN** a screen reader user focuses the Train item while Train is open
- **THEN** the item is announced with its name and as the current page

#### Scenario: Keyboard operation
- **WHEN** a keyboard user tabs to a navigation item and presses Enter
- **THEN** the corresponding section opens and focus moves to that section's main heading

### Requirement: First-launch welcome
On first launch, before any section is shown, the application SHALL present a welcome screen that lets the user choose a language and states that Hinay is intended for adults aged 18 and over and does not replace professional medical advice.

#### Scenario: First launch
- **WHEN** the application is opened on a device with no stored Hinay data
- **THEN** the welcome screen is shown with a language choice, the adult-audience notice and one primary action to continue

#### Scenario: Welcome is not repeated
- **WHEN** a user who has completed the welcome screen opens the application again
- **THEN** the welcome screen is not shown and the Today section is displayed

### Requirement: Purposeful empty states
Each primary section SHALL show an empty state when it has no content, explaining in one sentence what will appear there and offering at most one primary action.

#### Scenario: Section without content
- **WHEN** the user opens Train before any plan exists
- **THEN** the section shows a short explanation of what Train will contain and no more than one primary action

### Requirement: Settings access
The application SHALL provide a settings screen, reachable from every primary section, that contains at least language, theme, accent color, backup and data-deletion controls.

#### Scenario: Opening settings
- **WHEN** the user activates the settings control from any primary section
- **THEN** the settings screen is displayed with language, theme, accent, backup and delete-data entries
