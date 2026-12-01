import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, resolveApiUrl } from '../api/client';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
} from '../listings/listingOptions';

interface Listing {
  id: string;
  title: string;
  category: string;
  condition: string;
  photoUrl: string | null;
  isFree: boolean;
  exchangeFor: string | null;
  status: string;
}

interface ListingPage {
  items: Listing[];
  page: number;
  totalPages: number;
  total: number;
}

const PAGE_SIZE = 12;

export function ListingBrowser() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState('');
  const [data, setData] = useState<ListingPage | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError('');

    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });

    if (searchTerm) params.set('q', searchTerm);
    if (category) params.set('category', category);
    if (condition) params.set('condition', condition);

    apiRequest<ListingPage>(`/listings?${params.toString()}`)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Listings could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, searchTerm, category, condition]);

  const hasFilters = Boolean(searchTerm || category || condition);

  const clearFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setCategory('');
    setCondition('');
    setPage(1);
  };

  return (
    <section className="how-section" id="listings" aria-labelledby="listings-title">
      <div className="section-heading">
        <span className="eyebrow">Browse</span>
        <h2 id="listings-title">Latest listings</h2>
      </div>

      <div className="listing-filters">
        <div className="listing-filter-field">
          <label htmlFor="listing-search">Search</label>
          <input
            id="listing-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search titles and descriptions"
          />
        </div>

        <div className="listing-filter-field">
          <label htmlFor="listing-category-filter">Category</label>
          <select
            id="listing-category-filter"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {LISTING_CATEGORIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="listing-filter-field">
          <label htmlFor="listing-condition-filter">Condition</label>
          <select
            id="listing-condition-filter"
            value={condition}
            onChange={(event) => {
              setCondition(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Any condition</option>
            {LISTING_CONDITIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasFilters && (
        <div className="listing-filter-actions">
          <button
            className="button button-small button-ghost"
            type="button"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        </div>
      )}

      {error && <div className="alert" role="alert">{error}</div>}
      {isLoading && !data && <p aria-live="polite">Loading listings…</p>}
      {isLoading && data && (
        <p className="listing-loading" aria-live="polite">
          Updating listings…
        </p>
      )}

      {data && data.items.length === 0 && (
        <div className="listing-empty" role="status">
          <p>
            {hasFilters
              ? 'No listings match your search. Try different keywords or clear the filters.'
              : 'No listings yet. Check back soon.'}
          </p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="feature-grid">
          {data.items.map((listing) => (
            <Link
              className="feature-card listing-card-link"
              key={listing.id}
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
              <p>
                {listing.isFree
                  ? 'Free'
                  : `Exchange for: ${listing.exchangeFor ?? '—'}`}
              </p>
            </Link>
          ))}
        </div>
      )}

      {data && data.totalPages > 1 && (
        <nav className="hero-actions" aria-label="Listing pages">
          <button
            className="button button-small button-ghost"
            type="button"
            onClick={() => setPage((current) => current - 1)}
            disabled={isLoading || page <= 1}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {data.page} of {data.totalPages}
          </span>
          <button
            className="button button-small button-ghost"
            type="button"
            onClick={() => setPage((current) => current + 1)}
            disabled={isLoading || page >= data.totalPages}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
