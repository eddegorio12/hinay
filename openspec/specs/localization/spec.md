# localization Specification

## Purpose

Lets people use Hinay in English or Filipino and see money, numbers, dates and measurements in the conventions of their locale, starting with the Philippines and structured so community translators can add languages without code changes.

## Requirements

### Requirement: Supported languages
The application SHALL provide its complete interface in English (en) and Filipino (fil). Every user-visible string in the interface SHALL be translatable and SHALL NOT be hard-coded in a single language.

#### Scenario: Switching to Filipino
- **WHEN** the user selects Filipino in settings
- **THEN** all interface text on every screen is displayed in Filipino without a reload

#### Scenario: Untranslated string detection
- **WHEN** the automated checks run
- **THEN** any interface string missing from the English or Filipino translation files causes the checks to fail

### Requirement: Initial language selection
On first launch the application SHALL preselect Filipino if the device's preferred languages list Filipino or Tagalog before English, and English otherwise. The user's explicit choice SHALL take precedence on later launches.

#### Scenario: Device prefers Tagalog
- **WHEN** a new user's device lists Tagalog as its first preferred language
- **THEN** the welcome screen is shown in Filipino with Filipino preselected

#### Scenario: Explicit choice remembered
- **WHEN** the user chose English and the device language is later changed to Filipino
- **THEN** the application continues to display English

### Requirement: Translation fallback
If a string is missing in the selected language, the application SHALL display the English string instead of a blank, a key name or an error.

#### Scenario: Missing Filipino string at runtime
- **WHEN** a Filipino translation for a label is missing and Filipino is selected
- **THEN** the English text for that label is shown

### Requirement: Currency formatting
Money amounts SHALL be formatted according to the selected language and the user's currency. Philippine peso amounts SHALL use the ₱ symbol and the locale's digit grouping, with whole-peso amounts shown without decimals unless centavos are present.

#### Scenario: Peso amount in English
- **WHEN** an amount of 1500 PHP is displayed with English selected
- **THEN** it reads "₱1,500"

#### Scenario: Amount with centavos
- **WHEN** an amount of 42.50 PHP is displayed
- **THEN** it reads "₱42.50"

### Requirement: Date and number formatting
Dates, weekday names, times and numbers SHALL be formatted according to the selected language, using the device's time zone.

#### Scenario: Weekday in Filipino
- **WHEN** Monday, December 21 is displayed with Filipino selected
- **THEN** the weekday and month names are shown in Filipino

### Requirement: Measurement units
The user SHALL be able to choose metric or imperial units for body weight, height and food quantities. Metric SHALL be the default for the Philippines. Stored values SHALL be kept in metric so that changing units never alters the underlying data.

#### Scenario: Switching units
- **WHEN** a weight stored as 70 kg is viewed after the user switches to imperial
- **THEN** it is displayed as approximately 154 lb, and switching back shows 70 kg

### Requirement: Language declared to assistive technology
The document language SHALL match the selected interface language so that screen readers use the correct pronunciation.

#### Scenario: Screen reader language
- **WHEN** the user selects Filipino
- **THEN** the document's declared language changes to Filipino

### Requirement: Contributor-friendly translations
Translations SHALL be stored as plain data files, one set per language, so that a contributor can add or correct a language without changing application code.

#### Scenario: Correcting a translation
- **WHEN** a contributor edits a Filipino string in the Filipino translation file and rebuilds
- **THEN** the corrected text appears in the application with no other file changed
