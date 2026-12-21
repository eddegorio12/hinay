import type { PlanText } from '@/data';
import type { GroceryList } from '@/engine';
import type { Language } from '@/lib/preferences';
import { formatPesos, pick } from './text';

/**
 * The grocery list as plain text for the share sheet (grocery-list spec):
 * item names, quantities and prices only, never profile data.
 */
export function groceryListText(
  list: GroceryList,
  text: PlanText,
  language: Language,
  labels: { title: string; total: string },
): string {
  const lines = list.lines.map((line) => {
    const ingredient = text.ingredients[line.ingredientId];
    const units = line.buy
      .map((b) => `${b.count} × ${pick(ingredient?.units[b.unitId], language)}`)
      .join(' + ');
    return `- ${pick(ingredient?.name, language)}: ${units} (${formatPesos(line.centavos, language)})`;
  });
  return [labels.title, '', ...lines, '', labels.total].join('\n');
}
