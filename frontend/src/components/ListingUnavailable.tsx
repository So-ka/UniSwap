import { Link } from 'react-router-dom';

interface ListingUnavailableProps {
  isLoading: boolean;
  isNotFound: boolean;
  error: string;
}

export function ListingUnavailable({
  isLoading,
  isNotFound,
  error,
}: ListingUnavailableProps) {
  if (isLoading) {
    return (
      <main className="route-state" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <p>Loading listing…</p>
      </main>
    );
  }

  if (isNotFound) {
    return (
      <main className="route-state">
        <span className="eyebrow">Not found</span>
        <h1>This listing isn’t here.</h1>
        <p>It may have been removed or the link may be incorrect.</p>
        <Link className="button" to="/listings">
          Browse listings
        </Link>
      </main>
    );
  }

  return (
    <main className="route-state">
      <span className="eyebrow">Something went wrong</span>
      <h1>We couldn’t load this listing.</h1>
      <div className="alert" role="alert">
        {error || 'The listing could not be loaded.'}
      </div>
      <Link className="button" to="/listings">
        Browse listings
      </Link>
    </main>
  );
}
