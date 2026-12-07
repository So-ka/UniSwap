import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, resolveApiUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ListingContactCard } from '../components/ListingContactCard';
import { ListingRequestForm } from '../components/ListingRequestForm';
import { ListingUnavailable } from '../components/ListingUnavailable';
import { ReportListingForm } from '../components/ReportListingForm';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  STATUS_LABELS,
} from '../listings/listingOptions';
import { useListing } from '../listings/useListing';
import { useListingContact } from '../requests/useListingContact';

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
  const [exchangeError, setExchangeError] = useState('');
  const [isExchanging, setIsExchanging] = useState(false);
  const [exchangedId, setExchangedId] = useState('');
  const { contact, isLoading: isLoadingContact } = useListingContact(
    id,
    Boolean(user) && Boolean(listing) && listing?.status !== 'AVAILABLE',
  );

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

  const handleExchange = async () => {
    if (
      !window.confirm(
        `Mark "${listing.title}" as exchanged? It will be removed from browsing and search. This can’t be undone.`,
      )
    ) {
      return;
    }

    setExchangeError('');
    setIsExchanging(true);
    try {
      await apiRequest(
        `/listings/${encodeURIComponent(listing.id)}/exchange`,
        { method: 'POST' },
      );
      setExchangedId(listing.id);
    } catch (requestError) {
      setExchangeError(
        requestError instanceof Error
          ? requestError.message
          : 'The listing could not be updated.',
      );
    } finally {
      setIsExchanging(false);
    }
  };

  const status = exchangedId === listing.id ? 'EXCHANGED' : listing.status;
  const statusLabel = STATUS_LABELS[status] ?? status;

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
            <div className="listing-badge-row">
              {listing.isFree && (
                <span className="status-badge free-badge">Free</span>
              )}
              <span className={`status-badge status-${status.toLowerCase()}`}>
                {statusLabel}
              </span>
            </div>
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

          {!isOwner &&
            (listing.status === 'AVAILABLE' ? (
              user ? (
                <ListingRequestForm listingId={listing.id} />
              ) : (
                <p className="listing-request-login">
                  <Link className="text-link" to="/login">
                    Log in
                  </Link>{' '}
                  to request this item.
                </p>
              )
            ) : contact ? (
              <ListingContactCard
                contact={contact}
                heading="You’re connected"
                description="Your request was accepted. Reach out to the owner to arrange the exchange."
              />
            ) : isLoadingContact ? (
              <p className="listing-request-login" aria-live="polite">
                Checking contact details…
              </p>
            ) : (
              <div className="listing-unavailable-note" role="status">
                <h2>
                  {listing.status === 'EXCHANGED'
                    ? 'This item has been exchanged.'
                    : 'This item is reserved.'}
                </h2>
                <p>
                  {user
                    ? 'Contact details are shared only with the student whose request was accepted.'
                    : 'Log in to request items when they become available.'}
                </p>
              </div>
            ))}

          {!isOwner && user && <ReportListingForm listingId={listing.id} />}

          {isOwner && contact && (
            <ListingContactCard
              contact={contact}
              heading="Accepted student"
              description="Contact them to arrange the handover."
            />
          )}

          {isOwner && (
            <>
              {exchangeError && (
                <div className="alert" role="alert">{exchangeError}</div>
              )}
              {deleteError && (
                <div className="alert" role="alert">{deleteError}</div>
              )}
              <div className="listing-owner-actions">
                {status !== 'EXCHANGED' && (
                  <button
                    className="button button-small"
                    type="button"
                    onClick={handleExchange}
                    disabled={isExchanging || isDeleting}
                  >
                    {isExchanging ? 'Saving…' : 'Mark as exchanged'}
                  </button>
                )}
                <Link
                  className="button button-small button-ghost"
                  to={`/listings/${listing.id}/requests`}
                >
                  View requests
                </Link>
                <Link
                  className="button button-small button-ghost"
                  to={`/listings/${listing.id}/edit`}
                >
                  Edit listing
                </Link>
                <button
                  className="button button-small button-ghost button-danger"
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting || isExchanging}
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
