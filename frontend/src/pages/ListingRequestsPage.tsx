import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ListingUnavailable } from '../components/ListingUnavailable';
import { REQUEST_STATUS_LABELS } from '../listings/listingOptions';
import { useListing } from '../listings/useListing';
import {
  useListingRequests,
  type ListingRequest,
} from '../requests/useListingRequests';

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

export function ListingRequestsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { listing, error, isNotFound, isLoading } = useListing(id);
  const {
    items,
    error: requestsError,
    isLoading: isLoadingRequests,
    accept,
  } = useListingRequests(id);
  const [actionError, setActionError] = useState('');
  const [acceptingId, setAcceptingId] = useState('');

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
  const hasAcceptedRequest =
    items?.some((request) => request.status === 'ACCEPTED') ?? false;
  const isReserved =
    listing.status !== 'AVAILABLE' || hasAcceptedRequest;

  const handleAccept = async (request: ListingRequest) => {
    if (
      !window.confirm(
        `Accept ${request.requesterName}’s request and reserve "${listing.title}"? All other requests will be declined.`,
      )
    ) {
      return;
    }

    setActionError('');
    setAcceptingId(request.id);
    try {
      await accept(request.id);
    } catch (requestError) {
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : 'The request could not be accepted.',
      );
    } finally {
      setAcceptingId('');
    }
  };

  return (
    <main className="listing-detail">
      <Link
        className="text-link listing-back"
        to={`/listings/${listing.id}`}
      >
        <span aria-hidden="true">←</span> Back to listing
      </Link>

      <section
        className="requests-panel"
        aria-labelledby="requests-title"
      >
        <span className="eyebrow">Requests received</span>
        <h1 id="requests-title">{listing.title}</h1>
        <p className="requests-intro">
          Students who asked about this listing, newest first.
        </p>

        {!isOwner && (
          <div className="alert" role="alert">
            Only the owner can view requests for this listing.
          </div>
        )}

        {isOwner && requestsError && (
          <div className="alert" role="alert">
            {requestsError}
          </div>
        )}

        {isOwner && actionError && (
          <div className="alert" role="alert">
            {actionError}
          </div>
        )}

        {isOwner && isLoadingRequests && !items && (
          <p aria-live="polite">Loading requests…</p>
        )}

        {isOwner && isReserved && (
          <div className="request-reserved" role="status">
            <strong>
              {listing.status === 'EXCHANGED'
                ? 'This listing has been exchanged.'
                : 'This listing is reserved.'}
            </strong>
            <p>
              No further requests can be accepted for this listing.
            </p>
          </div>
        )}

        {isOwner && items && items.length === 0 && (
          <div className="listing-empty" role="status">
            <p>No requests yet. Check back after your listing gets attention.</p>
          </div>
        )}

        {isOwner && items && items.length > 0 && (
          <div className="requests-list">
            {items.map((request) => (
              <article
                className={`request-card request-${request.status.toLowerCase()}`}
                key={request.id}
              >
                <header>
                  <div className="request-card-title">
                    <strong>{request.requesterName}</strong>
                    <span
                      className={`status-badge status-${request.status.toLowerCase()}`}
                    >
                      {REQUEST_STATUS_LABELS[request.status] ?? request.status}
                    </span>
                  </div>
                  <time dateTime={request.createdAt}>
                    {formatDate(request.createdAt)}
                  </time>
                </header>
                <p>{request.message}</p>

                {request.status === 'ACCEPTED' && request.contactEmail && (
                  <p className="request-contact">
                    Contact:{' '}
                    <a
                      className="text-link"
                      href={`mailto:${request.contactEmail}`}
                    >
                      {request.contactEmail}
                    </a>
                  </p>
                )}

                {request.status === 'ACCEPTED' && request.expiresAt && (
                  <p className="request-expiry">
                    Reservation held until {formatDate(request.expiresAt)}.
                  </p>
                )}

                {request.status === 'PENDING' && !isReserved && (
                  <div className="request-actions">
                    <button
                      className="button button-small"
                      type="button"
                      onClick={() => handleAccept(request)}
                      disabled={Boolean(acceptingId)}
                    >
                      {acceptingId === request.id
                        ? 'Accepting…'
                        : 'Accept request'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
