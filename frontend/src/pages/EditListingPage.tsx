import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ListingForm } from '../components/ListingForm';
import { ListingUnavailable } from '../components/ListingUnavailable';
import { useListing } from '../listings/useListing';

export function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { listing, error, isNotFound, isLoading } = useListing(id);

  if (isLoading || isNotFound || error || !listing) {
    return (
      <ListingUnavailable
        isLoading={isLoading}
        isNotFound={isNotFound}
        error={error}
      />
    );
  }

  const detailPath = `/listings/${listing.id}`;

  if (user?.id !== listing.ownerId) {
    return (
      <main className="route-state">
        <span className="eyebrow">Not allowed</span>
        <h1>This isn’t your listing.</h1>
        <p>Only the owner can edit it.</p>
        <Link className="button" to={detailPath}>
          View listing
        </Link>
      </main>
    );
  }

  const handleSubmit = async (body: FormData) => {
    await apiRequest(`/listings/${encodeURIComponent(listing.id)}`, {
      method: 'PUT',
      body,
    });
    // The detail page fetches again, so the edits show right away.
    navigate(detailPath, { replace: true });
  };

  return (
    <main className="auth-page">
      <section className="form-card" aria-labelledby="listing-title">
        <span className="form-kicker">Your listing</span>
        <h2 id="listing-title">Edit listing</h2>
        <p className="form-subtitle">
          <Link to={detailPath}>Cancel and go back</Link>
        </p>

        <ListingForm
          key={listing.id}
          initialValues={{
            title: listing.title,
            description: listing.description,
            category: listing.category,
            condition: listing.condition,
            isFree: listing.isFree,
            exchangeFor: listing.exchangeFor ?? '',
          }}
          currentPhotoUrl={listing.photoUrl}
          submitLabel="Save changes"
          fallbackError="The listing could not be saved."
          onSubmit={handleSubmit}
        />
      </section>
    </main>
  );
}
