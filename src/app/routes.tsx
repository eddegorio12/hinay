import { createBrowserRouter, type RouteObject } from 'react-router';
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
      { index: true, ...section('today') },
      { path: 'train', ...section('train') },
      { path: 'meals', ...section('meals') },
      { path: 'plan', ...section('plan') },
      { path: 'progress', ...section('progress') },
      {
        path: 'settings',
        lazy: async () => ({
          Component: (await import('@/features/settings/SettingsScreen')).SettingsScreen,
        }),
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
