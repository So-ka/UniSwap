export interface ListingOption {
  value: string;
  label: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  textbooks: 'Textbooks',
  calculators: 'Calculators',
  electronics: 'Electronics',
  furniture: 'Furniture',
  other: 'Other',
};

export const CONDITION_LABELS: Record<string, string> = {
  new: 'New',
  like_new: 'Like new',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
};

export const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  EXCHANGED: 'Exchanged',
};

export const REQUEST_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const LISTING_CATEGORIES: ListingOption[] = Object.entries(
  CATEGORY_LABELS,
).map(([value, label]) => ({ value, label }));

export const LISTING_CONDITIONS: ListingOption[] = Object.entries(
  CONDITION_LABELS,
).map(([value, label]) => ({ value, label }));
