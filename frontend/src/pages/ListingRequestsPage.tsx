import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ListingUnavailable } from '../components/ListingUnavailable';
import { useListing } from '../listings/useListing';
import { useListingRequests } from '../requests/useListingRequests';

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
  } = useListingRequests(id);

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

        {isOwner && isLoadingRequests && !items && (
          <p aria-live="polite">Loading requests…</p>
        )}

        {isOwner && items && items.length === 0 && (
          <div className="listing-empty" role="status">
            <p>No requests yet. Check back after your listing gets attention.</p>
          </div>
        )}

        {isOwner && items && items.length > 0 && (
          <div className="requests-list">
            {items.map((request) => (
              <article className="request-card" key={request.id}>
                <header>
                  <strong>{request.requesterName}</strong>
                  <time dateTime={request.createdAt}>
                    {formatDate(request.createdAt)}
                  </time>
                </header>
                <p>{request.message}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
