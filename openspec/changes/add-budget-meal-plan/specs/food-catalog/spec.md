# Spec Delta

## Purpose

Defines the Philippines collection of ingredients and recipes that meal plans are built from: what each entry must contain, how it is checked, translated and credited, and how its versions are tracked.

## ADDED Requirements

### Requirement: Ingredient entries
Each ingredient SHALL have a stable id, English and Filipino names, energy, protein, carbohydrate and fat per 100 g edible portion, a shopping category, and diet tags marking pork, beef, other meat and seafood. It SHALL also have at least one purchasable unit with its weight and a source for its nutrition values.

#### Scenario: Valid ingredient
- **WHEN** CI validates an ingredient with all required fields and a nutrition source
- **THEN** validation passes

#### Scenario: Missing Filipino name
- **WHEN** an ingredient lacks a Filipino name
- **THEN** content validation fails in CI and names the ingredient and field

### Requirement: Recipe entries
Each recipe SHALL have a stable id, English and Filipino names and steps, a meal slot (breakfast or main dish), the number of servings, and its ingredients as amounts in grams referencing ingredient ids. It SHALL also have a source or credit.

#### Scenario: Unknown ingredient reference
- **WHEN** a recipe references an ingredient id that does not exist
- **THEN** content validation fails in CI and names the recipe and the missing id

### Requirement: Minimum coverage
The collection SHALL contain at least 8 breakfast recipes and 22 main-dish recipes. At least 3 breakfasts and 6 main dishes SHALL remain under each single exclusion (no pork, no beef, no seafood, vegetarian-leaning).

#### Scenario: Coverage check
- **WHEN** CI validates the collection
- **THEN** it fails if any slot or single exclusion falls below these counts, and reports the shortfall

### Requirement: Content is shown as text
Recipe and ingredient text SHALL be displayed as plain text and never interpreted as markup.

#### Scenario: Markup in a step
- **WHEN** a recipe step contains characters such as "<b>"
- **THEN** they are displayed literally

### Requirement: Content version
The collection SHALL carry a version that changes whenever any entry or price changes. Plans SHALL record the content version they were made with.

#### Scenario: Version recorded
- **WHEN** a plan is generated
- **THEN** the plan stores the content version in use

### Requirement: Sources and license are credited
The application SHALL provide an about-the-data screen, reachable from settings, that lists the collection's sources, the date each was retrieved, and its CC BY-SA 4.0 license.

#### Scenario: Viewing credits
- **WHEN** the user opens the about-the-data screen
- **THEN** every source in the collection is listed with its retrieval date and the license is named

### Requirement: Collection works offline
The collection needed to generate plans SHALL be available offline once the application has been installed or loaded once.

#### Scenario: Planning offline
- **WHEN** the device has no connection and the user regenerates the plan
- **THEN** the plan is generated from the stored collection without errors
