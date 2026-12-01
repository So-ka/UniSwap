export const LISTING_CATEGORIES = [
  'textbooks',
  'calculators',
  'electronics',
  'furniture',
  'other',
] as const;

export type ListingCategory = (typeof LISTING_CATEGORIES)[number];

export const LISTING_CONDITIONS = [
  'new',
  'like_new',
  'good',
  'fair',
  'poor',
] as const;

export type ListingCondition = (typeof LISTING_CONDITIONS)[number];

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export const ALLOWED_PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
