import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ListingCard, type ListingSummary } from '../components/ListingCard';

export function MyListingsPage() {
  const [items, setItems] = useState<ListingSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    apiRequest<{ items: ListingSummary[] }>('/listings/mine')
      .then((result) => {
        if (!cancelled) setItems(result.items);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Your listings could not be loaded.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main>
      <section className="how-section" aria-labelledby="my-listings-title">
        <div className="section-heading">
          <span className="eyebrow">Your history</span>
          <h1 id="my-listings-title">My listings</h1>
        </div>

        {error && <div className="alert" role="alert">{error}</div>}
        {!items && !error && <p aria-live="polite">Loading your listings…</p>}

        {items && items.length === 0 && (
          <div className="listing-empty" role="status">
            <p>
              You haven’t posted anything yet.{' '}
              <Link className="text-link" to="/listings/new">
                Create a listing
              </Link>
            </p>
          </div>
        )}

        {items && items.length > 0 && (
          <div className="feature-grid">
            {items.map((listing) => (
              <ListingCard key={listing.id} listing={listing} showStatus />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
