import type { LucideIcon } from 'lucide-react';
import { Moon, Sparkles, Utensils } from 'lucide-react';

export type Category = 'secondary' | 'nutrition' | 'recovery';

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  secondary: Sparkles,
  nutrition: Utensils,
  recovery: Moon,
};

/** Text (icon) color class per category. */
export const CATEGORY_TEXT: Record<Category, string> = {
  secondary: 'text-category-secondary',
  nutrition: 'text-category-nutrition',
  recovery: 'text-category-recovery',
};

/** Leading border per category, for cards. Always pair it with a CategoryTag. */
export const CATEGORY_BORDER: Record<Category, string> = {
  secondary: 'border-s-4 border-category-secondary',
  nutrition: 'border-s-4 border-category-nutrition',
  recovery: 'border-s-4 border-category-recovery',
};
