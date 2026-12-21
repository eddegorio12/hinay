/** Grocery-list groups, in shopping order. Shared with content validation. */
export const SHOPPING_CATEGORIES = [
  'produce',
  'meat-seafood',
  'eggs-dairy',
  'rice-grains',
  'pantry',
  'condiments',
] as const;

export type ShoppingCategory = (typeof SHOPPING_CATEGORIES)[number];
