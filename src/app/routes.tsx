import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { loadNamespaces } from '@/lib/i18n';
import type { SectionKey } from './sections';
import { Layout } from './Layout';
import { NotFound } from './NotFound';
import { RouteError } from './RouteError';

/** Each section is its own lazily loaded route, so a first visit downloads only the shell. */
function section(key: SectionKey): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => {
      const { SectionPage } = await import('@/features/sections/SectionPage');
      return { Component: () => <SectionPage section={key} /> };
    },
  };
}

/** All meal-plan screens come from one module, through this single import call. */
const mealPlanScreens = () => import('@/features/meal-plan/screens');

/** Translation namespaces the meal-plan screens use, loaded with them. */
const MEAL_PLAN_NAMESPACES = ['plan', 'reasons'];

/** A lazily loaded screen: the module, the name of its component and the namespaces it needs. */
function screen(
  load: () => Promise<Record<string, unknown>>,
  name: string,
  namespaces: readonly string[] = MEAL_PLAN_NAMESPACES,
): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => {
      const [module] = await Promise.all([load(), loadNamespaces(namespaces)]);
      return { Component: module[name] as React.ComponentType };
    },
  };
}

export const routes: RouteObject[] = [
  {
    // Living style guide for contributors: every design-system component in one place.
    // Lazy, so it adds nothing to a normal visit.
    path: '/design-system',
    errorElement: <RouteError />,
    lazy: async () => ({ Component: (await import('@/ui/gallery/Gallery')).Gallery }),
  },
  {
    path: '/welcome',
    errorElement: <RouteError />,
    lazy: async () => ({ Component: (await import('@/features/welcome/WelcomeScreen')).WelcomeScreen }),
  },
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, ...screen(mealPlanScreens, 'TodayScreen') },
      { path: 'train', ...section('train') },
      { path: 'meals', ...screen(mealPlanScreens, 'MealsScreen') },
      {
        path: 'meals/:recipeId',
        ...screen(mealPlanScreens, 'RecipeScreen'),
      },
      { path: 'plan', ...screen(mealPlanScreens, 'PlanScreen') },
      {
        path: 'plan/groceries',
        ...screen(mealPlanScreens, 'GroceryScreen'),
      },
      { path: 'progress', ...section('progress') },
      { path: 'onboarding', element: <Navigate to="/onboarding/goal" replace /> },
      {
        path: 'onboarding/:step',
        ...screen(mealPlanScreens, 'OnboardingScreen'),
      },
      {
        path: 'settings/profile',
        ...screen(mealPlanScreens, 'ProfileSettings'),
      },
      {
        path: 'settings/prices',
        ...screen(mealPlanScreens, 'PriceSettings'),
      },
      { path: 'settings/about-data', ...screen(mealPlanScreens, 'AboutData') },
      {
        path: 'settings',
        ...screen(() => import('@/features/settings/SettingsScreen'), 'SettingsScreen', ['plan']),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];

export function createAppRouter() {
  // BASE_URL ends with "/"; the router expects no trailing slash except for the root.
  const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
  return createBrowserRouter(routes, { basename });
}
