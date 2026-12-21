# design-system Specification

## Purpose

Defines Hinay's visual language and the accessibility guarantees every screen must meet, so the application looks consistent and premium in both themes and remains usable for people with low vision, motion sensitivity or limited dexterity.

## Requirements

### Requirement: Dark and light themes
The application SHALL offer dark, light and system theme options. System SHALL be the default and SHALL follow the device's color-scheme preference, including when it changes while the application is open.

#### Scenario: Default follows device
- **WHEN** a new user's device is set to a light color scheme
- **THEN** the application is displayed in the light theme

#### Scenario: Device preference changes
- **WHEN** the theme setting is System and the device switches from light to dark
- **THEN** the application switches to the dark theme without a reload

#### Scenario: Explicit choice persists
- **WHEN** the user selects the dark theme and later reopens the application on a light-scheme device
- **THEN** the application is displayed in the dark theme

### Requirement: Default dark palette
The dark theme SHALL use Midnight #0B0D10 as the page background, Graphite #171A20 for cards, Soft white #F5F7FA for primary text and Electric lime #C4F56A as the default accent, with Mint #70D6B1, Apricot #FFB86B and Lavender #A79BFF reserved as category colors for secondary, nutrition and recovery content.

#### Scenario: Dark theme surfaces
- **WHEN** the dark theme is active with the default accent
- **THEN** the page background, card surfaces, primary text and primary buttons use Midnight, Graphite, Soft white and Electric lime respectively

### Requirement: Selectable accent color
The user SHALL be able to choose the accent color from a fixed set of at least four options. Each option SHALL have a dark-theme and a light-theme variant that both meet the contrast requirements.

#### Scenario: Changing accent
- **WHEN** the user selects a different accent color in settings
- **THEN** primary buttons, the current navigation item and progress indicators use the selected accent immediately and after restart

### Requirement: Text contrast
All text SHALL have a contrast ratio of at least 4.5:1 against its background, and text at least 24 CSS pixels, or at least 18.66 CSS pixels and bold, SHALL have at least 3:1, in both themes and with every accent option.

#### Scenario: Text on accent buttons
- **WHEN** a primary button uses an accent color as its background
- **THEN** the button label uses a color with at least 4.5:1 contrast against that accent

#### Scenario: Automated contrast check
- **WHEN** the automated accessibility checks run against each primary screen in both themes
- **THEN** no color-contrast violations are reported

### Requirement: Non-text contrast
Focus indicators, form-control borders, icons that convey meaning, and chart or progress marks SHALL have at least 3:1 contrast against adjacent colors.

#### Scenario: Visible keyboard focus
- **WHEN** a keyboard user moves focus to any interactive element
- **THEN** a focus indicator with at least 3:1 contrast against its surroundings is visible

### Requirement: Touch target size
Every interactive element SHALL have a target area of at least 44 by 44 CSS pixels, or SHALL be spaced so that a 44-pixel circle centered on it does not overlap another target.

#### Scenario: Small icon button
- **WHEN** an icon-only button has a 24-pixel visible icon
- **THEN** its activatable area is at least 44 by 44 CSS pixels

### Requirement: Text scaling
Layouts SHALL remain usable, without loss of content or function and without horizontal scrolling on a 320-pixel-wide viewport, when text is enlarged to 200 percent through browser or system settings.

#### Scenario: Enlarged text on a small phone
- **WHEN** text size is set to 200 percent on a 320-pixel-wide viewport
- **THEN** all text on each primary screen is readable without horizontal scrolling and no controls are clipped or overlapped

### Requirement: Reduced motion
When the device requests reduced motion, the application SHALL replace movement-based transitions and animations with instant changes or simple fades of 150 milliseconds or less, and SHALL not auto-play decorative motion.

#### Scenario: Reduced motion preference
- **WHEN** the device's reduced-motion preference is enabled and the user changes sections
- **THEN** the new section appears without sliding, scaling or parallax movement

### Requirement: Meaning not conveyed by color alone
Status, categories and state SHALL be distinguishable without color perception, through text, icons or shape in addition to color.

#### Scenario: Category identification
- **WHEN** nutrition and recovery items appear together
- **THEN** each item has an icon or text label identifying its category in addition to its category color

### Requirement: One primary action per screen
Each screen SHALL present at most one visually primary action. Other actions SHALL use secondary or tertiary styles.

#### Scenario: Screen with several actions
- **WHEN** a screen offers both a main action and alternative actions
- **THEN** only the main action uses the primary button style
