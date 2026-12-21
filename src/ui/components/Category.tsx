import { cn } from '../cn';
import { CATEGORY_ICON, CATEGORY_TEXT, type Category } from './categories';

export interface CategoryTagProps {
  category: Category;
  /** Translated category name, always shown: color is never the only cue. */
  label: string;
  className?: string;
}

/** Identifies an item's category by icon and text label in addition to its color. */
export function CategoryTag({ category, label, className }: CategoryTagProps) {
  const Icon = CATEGORY_ICON[category];
  return (
    <span
      data-category={category}
      className={cn('inline-flex items-center gap-1.5 text-sm font-semibold text-text', className)}
    >
      <Icon aria-hidden="true" focusable="false" size={18} className={CATEGORY_TEXT[category]} />
      <span>{label}</span>
    </span>
  );
}
