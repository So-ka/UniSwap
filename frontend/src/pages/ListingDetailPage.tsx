import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, resolveApiUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ListingUnavailable } from '../components/ListingUnavailable';
import { CATEGORY_LABELS, CONDITION_LABELS } from '../listings/listingOptions';
import { useListing } from '../listings/useListing';

const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  EXCHANGED: 'Exchanged',
};

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { listing, error, isNotFound, isLoading } = useListing(id);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  if (isLoading || isNotFound || error || !listing) {
    return (
      <ListingUnavailable
        isLoading={isLoading}
        isNotFound={isNotFound}
        error={error}
      />
    );
  }

  const isOwner = user?.id === listing.ownerId;

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${listing.title}"? This can’t be undone.`)) {
      return;
    }

    setDeleteError('');
    setIsDeleting(true);
    try {
      await apiRequest<void>(`/listings/${encodeURIComponent(listing.id)}`, {
        method: 'DELETE',
      });
      navigate('/listings', { replace: true });
    } catch (requestError) {
      setDeleteError(
        requestError instanceof Error
          ? requestError.message
          : 'The listing could not be deleted.',
      );
      setIsDeleting(false);
    }
  };

  const statusLabel = STATUS_LABELS[listing.status] ?? listing.status;

  return (
    <main className="listing-detail">
      <Link className="text-link listing-back" to="/listings">
        <span aria-hidden="true">←</span> Back to listings
      </Link>

      <article className="listing-detail-card" aria-labelledby="listing-detail-title">
        <div className="listing-detail-photo">
          {listing.photoUrl ? (
            <img src={resolveApiUrl(listing.photoUrl)} alt={listing.title} />
          ) : (
            <div
              className="listing-detail-placeholder"
              role="img"
              aria-label="No photo available"
            >
              📦
            </div>
          )}
        </div>

        <div className="listing-detail-body">
          <span className="eyebrow">
            {CATEGORY_LABELS[listing.category] ?? listing.category}
          </span>

          <div className="listing-detail-heading">
            <h1 id="listing-detail-title">{listing.title}</h1>
            <span className={`status-badge status-${listing.status.toLowerCase()}`}>
              {statusLabel}
            </span>
          </div>

          <p className="listing-detail-price">
            {listing.isFree
              ? 'Free to take'
              : `Exchange for: ${listing.exchangeFor ?? '—'}`}
          </p>

          <p className="listing-detail-description">{listing.description}</p>

          <dl className="listing-meta">
            <div>
              <dt>Posted by</dt>
              <dd>{listing.ownerName}</dd>
            </div>
            <div>
              <dt>Condition</dt>
              <dd>
                {CONDITION_LABELS[listing.condition] ?? listing.condition}
              </dd>
            </div>
            <div>
              <dt>Posted on</dt>
              <dd>{formatDate(listing.createdAt)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{statusLabel}</dd>
            </div>
          </dl>

          {isOwner && (
            <>
              {deleteError && (
                <div className="alert" role="alert">{deleteError}</div>
              )}
              <div className="listing-owner-actions">
                <Link
                  className="button button-small"
                  to={`/listings/${listing.id}/edit`}
                >
                  Edit listing
                </Link>
                <button
                  className="button button-small button-ghost button-danger"
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Deleting…' : 'Delete listing'}
                </button>
              </div>
            </>
          )}
        </div>
      </article>
    </main>
  );
}
