# Spec Delta

## Purpose

Collects and keeps the personal details Hinay needs to plan meals: body measurements, goal, activity, weekly food budget, household size and dietary exclusions. Also decides whether Hinay can safely give the user targets at all.

## ADDED Requirements

### Requirement: Onboarding collects the planning profile
After the welcome screen, the application SHALL offer onboarding that asks for goal (lose, maintain or gain weight), sex, age, height, weight, activity level, weekly food budget, household size and dietary exclusions, one short step at a time.

#### Scenario: Starting onboarding
- **WHEN** a user who has completed the welcome screen and has no profile opens Today
- **THEN** Today's empty state offers one primary action that starts onboarding

#### Scenario: Completing onboarding
- **WHEN** the user answers every onboarding step and confirms
- **THEN** the profile is saved on the device and the first weekly plan is generated

#### Scenario: Leaving onboarding part-way
- **WHEN** the user leaves onboarding before confirming
- **THEN** no profile is saved, and the next visit to Today offers onboarding again

### Requirement: Measurements accept the user's units
Height and weight SHALL be entered in the user's chosen unit system and stored in metric units.

#### Scenario: Imperial entry
- **WHEN** a user with imperial units enters a height of 5 ft 4 in and a weight of 150 lb
- **THEN** the profile stores about 162.6 cm and 68.0 kg, and both values are displayed back in feet, inches and pounds

### Requirement: Profile values are validated
Onboarding and profile editing SHALL reject values outside these ranges: age 18 to 100 years, height 120 to 230 cm, weight 30 to 300 kg, weekly budget 1 to 100,000 PHP, household size 1 to 10. Each rejected value SHALL be explained next to its field.

#### Scenario: Out-of-range age
- **WHEN** the user enters an age of 16
- **THEN** the step cannot be completed and the field explains that Hinay is for adults aged 18 and over

#### Scenario: Out-of-range budget
- **WHEN** the user enters a weekly budget of 0
- **THEN** the step cannot be completed and the field states the accepted range

### Requirement: Dietary exclusions
The profile SHALL let the user choose any combination of these exclusions: no pork, no beef, no seafood, and vegetarian-leaning (no meat or seafood, with eggs and dairy allowed). Allergies SHALL NOT be offered as an option.

#### Scenario: Choosing exclusions
- **WHEN** the user selects "no pork" and "no seafood"
- **THEN** both exclusions are saved in the profile

#### Scenario: Allergy disclaimer
- **WHEN** the user views the dietary exclusions step
- **THEN** the step states that Hinay does not handle food allergies and that users with allergies must check every recipe themselves

### Requirement: Eligibility for targets
Onboarding SHALL ask whether the user is pregnant or breastfeeding, or has a medical condition that affects their diet. If the answer is yes, the application SHALL NOT compute targets or generate a plan. It SHALL instead recommend consulting a health professional.

#### Scenario: Ineligible user
- **WHEN** the user answers that they are pregnant
- **THEN** no targets or plan are created, a message recommends consulting a health professional, and the rest of the application stays usable

#### Scenario: Changing the answer later
- **WHEN** an ineligible user later edits the profile and answers no
- **THEN** targets are computed and a plan is generated

### Requirement: Editing the profile
The application SHALL let the user view and edit every profile value from settings. A change to the goal, body measurements, activity level, budget, household size or exclusions SHALL offer to regenerate the current plan and SHALL NOT change the plan without the user's confirmation.

#### Scenario: Budget changed
- **WHEN** the user lowers the weekly budget in settings
- **THEN** the change is saved and the user is asked whether to regenerate this week's plan with the new budget

#### Scenario: Declining regeneration
- **WHEN** the user declines regeneration after a profile change
- **THEN** the existing plan stays unchanged and the Plan section notes that it was made with earlier settings

### Requirement: Profile stays on the device
Profile data SHALL be stored only on the device. It SHALL be included in encrypted backups and removed by delete-all-data, and SHALL never be sent over the network.

#### Scenario: Backup includes the profile
- **WHEN** the user exports a backup and restores it on another device
- **THEN** the restored application has the same profile values
