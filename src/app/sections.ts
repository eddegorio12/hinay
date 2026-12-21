import type { LucideIcon } from 'lucide-react';
import { CalendarDays, ChartNoAxesColumn, Dumbbell, House, Utensils } from 'lucide-react';

/** The five primary sections, in navigation order (app-shell spec). */
export const SECTIONS = [
  { key: 'today', path: '/', icon: House },
  { key: 'train', path: '/train', icon: Dumbbell },
  { key: 'meals', path: '/meals', icon: Utensils },
  { key: 'plan', path: '/plan', icon: CalendarDays },
  { key: 'progress', path: '/progress', icon: ChartNoAxesColumn },
] as const satisfies readonly { key: string; path: string; icon: LucideIcon }[];

export type SectionKey = (typeof SECTIONS)[number]['key'];
