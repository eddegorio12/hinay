/**
 * Every meal-plan screen in one lazily loaded module. The router imports it from
 * a single call site, so the first download carries one dependency list for
 * these screens instead of one per route.
 */
export { TodayScreen } from './TodayScreen';
export { MealsScreen } from './MealsScreen';
export { RecipeScreen } from './RecipeScreen';
export { PlanScreen } from './PlanScreen';
export { GroceryScreen } from './GroceryScreen';
export { OnboardingScreen } from '@/features/onboarding/OnboardingScreen';
export { ProfileSettings } from '@/features/settings/ProfileSettings';
export { PriceSettings } from '@/features/settings/PriceSettings';
export { AboutData } from '@/features/settings/AboutData';
