# Spec Delta

## Purpose

Turns the week's meal plan into a shopping list of things a person can actually buy in a Philippine market or grocery, with an honest estimated total.

## ADDED Requirements

### Requirement: List combines the week's ingredients
The grocery list SHALL combine every ingredient used by the plan, including rice and leftovers counted once, into one line per ingredient, grouped by shopping category (for example produce, meat and seafood, eggs and dairy, pantry).

#### Scenario: Shared ingredient
- **WHEN** three planned recipes each use onions
- **THEN** the list has one onion line covering the total amount

### Requirement: Quantities in purchasable units
Each line SHALL be rounded up to whole purchasable units defined for the ingredient, such as a tray of eggs, a bundle of kangkong or a kilogram of rice. It SHALL show the needed amount next to the amount bought, and SHALL choose the cheapest combination of units that covers the need.

#### Scenario: Rounding up
- **WHEN** the plan needs 9 eggs and eggs are sold by the piece and by the tray of 30
- **THEN** the line shows 9 eggs bought by the piece, unless a tray costs less than 9 pieces

#### Scenario: Part of a unit left over
- **WHEN** the plan needs 300 g of cabbage and cabbage is sold by the whole head of about 1 kg
- **THEN** the line shows 1 head bought and notes that about 700 g will be left over

### Requirement: Estimated total with price date
The list SHALL show an estimated total in PHP, labeled as an estimate. It SHALL show the date of the oldest reference price used and how many lines use the user's own prices.

#### Scenario: Viewing the total
- **WHEN** the user opens the grocery list
- **THEN** the total is shown as an estimate, for example "About ₱1,850", with "Prices as of" a date and a count of items priced by the user

### Requirement: Checking off items
The user SHALL be able to check off lines while shopping. Checked state SHALL be saved on the device, belong to the current plan, and SHALL NOT change the plan or the total.

#### Scenario: Shopping offline
- **WHEN** the user checks off items with no network connection and reopens the app later
- **THEN** the same items are still checked

#### Scenario: New plan clears checks
- **WHEN** the plan is regenerated
- **THEN** the new grocery list starts with no items checked

### Requirement: Setting a price from the list
Each line SHALL offer a way to enter the price the user actually paid or sees for that purchasable unit, which becomes the user's price for that item.

#### Scenario: Entering a price
- **WHEN** the user enters ₱20 for one bundle of kangkong from its grocery line
- **THEN** the price is saved as the user's price for kangkong bundles and the list total updates

### Requirement: Sharing the list
The user SHALL be able to share the grocery list as plain text through the device's share sheet, or copy it where sharing is unavailable. The shared text SHALL contain only item names, quantities and optional prices, and no profile data.

#### Scenario: Sharing to a family member
- **WHEN** the user shares the list
- **THEN** the share sheet opens with a plain-text list of items and quantities in the user's language
