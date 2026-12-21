# Spec Delta

## Purpose

Decides which price Hinay uses for each purchasable unit: a sourced, dated reference price from the content collection, or the user's own price kept on their device.

## ADDED Requirements

### Requirement: Reference prices
Every purchasable unit in the Philippines collection SHALL have a reference price in PHP with a source and the date the price was observed. The reference prices SHALL ship with the application and work offline.

#### Scenario: First plan with no user prices
- **WHEN** a new user generates their first plan offline
- **THEN** every grocery line is priced from reference prices and the list shows their date

### Requirement: User price overrides
The user SHALL be able to set, change and clear their own price for any purchasable unit, from the grocery list or from a prices screen in settings. A user price SHALL take precedence over the reference price for that unit.

#### Scenario: Override applies
- **WHEN** the user sets their own price for a tray of eggs
- **THEN** every later estimate uses that price for trays of eggs, and the line is marked as using the user's price

#### Scenario: Clearing an override
- **WHEN** the user clears their price for a tray of eggs
- **THEN** estimates use the reference price again

### Requirement: Price changes and existing plans
A price change SHALL update the grocery list estimate and the plan's displayed weekly cost right away. It SHALL NOT change which meals are planned until the user regenerates the plan.

#### Scenario: Price raised mid-week
- **WHEN** the user raises the price of chicken and the new estimate goes over the budget
- **THEN** the meals stay the same, the estimate shows the new total, and the Plan section notes that it is over budget and offers regeneration

### Requirement: Stale reference prices are disclosed
When the oldest reference price used in an estimate is more than 180 days old, the estimate SHALL say that prices may have changed and suggest entering current prices.

#### Scenario: Old price data
- **WHEN** an estimate uses a reference price observed 200 days ago
- **THEN** the grocery total carries a notice that prices may have changed since then

### Requirement: User prices stay on the device
User prices SHALL be stored only on the device and SHALL never be sent over the network. They SHALL be included in encrypted backups and removed by delete-all-data.

#### Scenario: Backup includes prices
- **WHEN** the user restores a backup that contains their own prices
- **THEN** the same prices apply on the restored device
