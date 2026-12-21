# Spec Delta

## Purpose

Builds a week of familiar Filipino meals that fits the user's peso budget, targets and dietary exclusions, explains every choice, and says honestly when the budget cannot meet the targets.

## ADDED Requirements

### Requirement: Weekly plan structure
A plan SHALL cover 7 consecutive days starting on the day it is generated. Each day SHALL have three meals (breakfast, lunch and dinner), each made of one recipe plus a stated portion of cooked rice. Quantities SHALL be scaled to the household size, while nutrition SHALL be shown per person.

#### Scenario: New plan
- **WHEN** a plan is generated for a household of 3 on a Wednesday
- **THEN** it covers Wednesday to the following Tuesday with 21 meals, each showing a recipe, a rice portion and quantities for 3 people

### Requirement: Dietary exclusions are never violated
A plan SHALL NOT contain any recipe that includes an ingredient excluded by the user's profile.

#### Scenario: No pork
- **WHEN** the profile excludes pork
- **THEN** no meal in the plan uses an ingredient tagged as pork

#### Scenario: Too few recipes after exclusions
- **WHEN** the exclusions leave fewer recipes than a slot needs for variety
- **THEN** a plan is still generated with the remaining recipes repeated, and the plan states that more variety needs fewer exclusions

### Requirement: Plan fits the weekly budget
The plan's estimated grocery cost SHALL NOT exceed the weekly budget unless even the cheapest plan the collection allows exceeds it. When the budget is at or above the budget the application estimates the targets need, the plan SHALL meet the nutrition aims: daily energy within 10% of the target and daily protein of at least 90% of it.

#### Scenario: Comfortable budget
- **WHEN** the budget is at or above the estimated budget needed for the targets
- **THEN** the plan's estimated grocery cost is at or below the budget and every day meets the nutrition aims

#### Scenario: Budget below the cheapest plan
- **WHEN** the budget is lower than the cheapest plan the collection allows
- **THEN** the cheapest plan is generated, and the Plan section states its estimated cost and that no cheaper week is possible with the current recipes

### Requirement: Honest budget shortfall
When no plan can meet the budget and the nutrition aims together, the application SHALL generate the closest plan within the budget. It SHALL state which aim falls short, by how much on average, and roughly what weekly budget would meet it.

#### Scenario: Budget too low for protein
- **WHEN** the budget cannot cover the protein target
- **THEN** the plan stays within the budget, and the Plan section states the average daily protein reached as a percentage of the target and an estimated budget that would meet it

### Requirement: Variety
No recipe SHALL be planned on more than 2 days of the same week, unless exclusions leave too few recipes. A dinner MAY be planned again as the next day's lunch, labeled as leftovers, and this counts as one cooking.

#### Scenario: Leftovers
- **WHEN** the plan reuses Monday's dinner as Tuesday's lunch
- **THEN** Tuesday's lunch is labeled as leftovers and the grocery list counts the ingredients once, for the larger cooked quantity

### Requirement: Plans are reproducible
The same profile, targets, content version, effective prices and seed SHALL always produce the same plan for the same engine version.

#### Scenario: Same inputs
- **WHEN** a plan is generated twice from identical inputs and the same seed
- **THEN** both plans are identical, including costs and reasons

### Requirement: Regenerating a plan
The user SHALL be able to regenerate the current week's plan. Regeneration SHALL use a new seed and SHALL replace the plan only after the user confirms.

#### Scenario: Regenerate
- **WHEN** the user chooses to regenerate the plan and confirms
- **THEN** a new plan replaces the current one, differing in at least one meal when alternatives exist

### Requirement: Stored plans are stable
A stored plan SHALL NOT change when the content collection, prices or engine are updated. The application SHALL note when a plan was made with older content or prices and offer regeneration.

#### Scenario: Content updated
- **WHEN** a new app version ships updated recipes or prices
- **THEN** the existing plan is unchanged and the Plan section offers to regenerate with the latest data

### Requirement: Why this meal
Every planned meal SHALL offer a "Why this?" explanation in the user's language, naming the main reasons it was chosen, such as fit to the remaining energy or protein, cost, shared ingredients or leftovers.

#### Scenario: Asking why
- **WHEN** the user opens "Why this?" on a planned meal
- **THEN** at least one specific reason is shown, such as "Uses the eggs already on your list"

### Requirement: Plan shown across sections
Once a plan exists, Today SHALL show today's three meals and progress toward today's targets. Meals SHALL list the week's recipes, each with ingredients, steps, servings and nutrition per person. Plan SHALL show the 7 days, the estimated weekly cost against the budget and a link to the grocery list.

#### Scenario: Opening Today with a plan
- **WHEN** the user opens Today on a day covered by the plan
- **THEN** today's breakfast, lunch and dinner are shown with their rice portions and today's planned energy and protein against the targets

#### Scenario: Plan has ended
- **WHEN** the user opens Today after the last day of the plan
- **THEN** Today offers one primary action to plan the next week

### Requirement: Plans stay on the device
Plans SHALL be stored only on the device. They SHALL be included in encrypted backups and removed by delete-all-data.

#### Scenario: Restore keeps the plan
- **WHEN** a backup made with a plan is restored on another device
- **THEN** the same plan, with the same meals and costs, is shown
