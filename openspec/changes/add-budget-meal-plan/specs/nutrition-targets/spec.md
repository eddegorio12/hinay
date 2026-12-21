# Spec Delta

## Purpose

Turns the user's profile into daily energy and protein targets that are safe, explainable and reproducible, so the meal plan has a clear nutritional aim.

## ADDED Requirements

### Requirement: Daily energy target
The application SHALL estimate resting energy use with the Mifflin-St Jeor equation, multiply it by the activity factor (sedentary 1.2, lightly active 1.375, moderately active 1.55, very active 1.725), then adjust it for the goal: minus 20% to lose weight, unchanged to maintain, plus 10% to gain. The result SHALL be rounded to the nearest 10 kcal.

#### Scenario: Weight-loss target
- **WHEN** the profile is female, 30 years, 160 cm, 60 kg, sedentary, goal lose weight
- **THEN** the daily energy target is 1,240 kcal

#### Scenario: Maintenance target
- **WHEN** the profile is male, 40 years, 170 cm, 70 kg, moderately active, goal maintain
- **THEN** the daily energy target is 2,430 kcal

### Requirement: Sex options for estimation
The sex question SHALL offer female, male and "prefer not to say". For "prefer not to say", the estimate SHALL use the midpoint of the female and male equation constants, and the target's reasons SHALL say so.

#### Scenario: Prefer not to say
- **WHEN** the user chooses "prefer not to say"
- **THEN** targets are computed and the reasons explain that a midpoint estimate was used

### Requirement: Safety floor for energy
The daily energy target SHALL never be below 1,200 kcal for female profiles, 1,500 kcal for male profiles or 1,350 kcal for "prefer not to say". When the goal adjustment would go lower, the target SHALL be raised to the floor and the reasons SHALL say so.

#### Scenario: Target raised to the floor
- **WHEN** the profile is female, 65 years, 150 cm, 45 kg, sedentary, goal lose weight
- **THEN** the daily energy target is 1,200 kcal and a reason states that it was raised to the minimum Hinay will plan for

### Requirement: Daily protein target
The daily protein target SHALL be 1.6 g per kg of body weight for the lose and gain goals and 1.2 g per kg for the maintain goal, rounded to the nearest gram.

#### Scenario: Protein for weight loss
- **WHEN** the profile weighs 60 kg and the goal is lose weight
- **THEN** the daily protein target is 96 g

### Requirement: Targets explain themselves
Every target SHALL come with plain-language reasons in the user's language naming the inputs that shaped it, shown when the user asks why. The reasons SHALL state that the targets are estimates and not medical advice.

#### Scenario: Viewing why
- **WHEN** the user opens "Why this?" on the energy target
- **THEN** the explanation names the goal, activity level and any floor applied, and states that the number is an estimate, not medical advice

### Requirement: Targets are reproducible
The same profile SHALL always produce the same targets for the same engine version.

#### Scenario: Recomputing
- **WHEN** targets are computed twice from an unchanged profile
- **THEN** both results are identical, including their reasons
