import { Link } from 'react-router-dom';
import { resolveApiUrl } from '../api/client';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
} from '../listings/listingOptions';

export interface ListingSummary {
  id: string;
  title: string;
  category: string;
  condition: string;
  photoUrl: string | null;
  isFree: boolean;
  exchangeFor: string | null;
  status: string;
}

interface ListingCardProps {
  listing: ListingSummary;
  showStatus?: boolean;
}

export function ListingCard({ listing, showStatus = false }: ListingCardProps) {
  return (
    <Link
      className="feature-card listing-card-link"
      to={`/listings/${listing.id}`}
      aria-label={`View ${listing.title}`}
    >
      {listing.photoUrl ? (
        <img
          src={resolveApiUrl(listing.photoUrl)}
          alt={listing.title}
          loading="lazy"
          style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover' }}
        />
      ) : (
        <div
          className="feature-icon"
          aria-label="No photo"
          style={{ width: '100%', aspectRatio: '4 / 3' }}
        >
          📦
        </div>
      )}
      {(showStatus || listing.isFree) && (
        <div className="listing-badge-row">
          {showStatus && (
            <span className={`status-badge status-${listing.status.toLowerCase()}`}>
              {STATUS_LABELS[listing.status] ?? listing.status}
            </span>
          )}
          {listing.isFree && (
            <span className="status-badge free-badge">Free</span>
          )}
        </div>
      )}
      <h3>{listing.title}</h3>
      <p>
        {CATEGORY_LABELS[listing.category] ?? listing.category}
        {listing.condition && (
          <>
            {' · '}
            {CONDITION_LABELS[listing.condition] ?? listing.condition}
          </>
        )}
      </p>
      {!listing.isFree && (
        <p>Exchange for: {listing.exchangeFor ?? '—'}</p>
      )}
    </Link>
  );
}
