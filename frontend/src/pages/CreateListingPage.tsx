import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ListingForm } from '../components/ListingForm';

export function CreateListingPage() {
  const [createdCount, setCreatedCount] = useState(0);
  const [created, setCreated] = useState(false);

  const handleSubmit = async (body: FormData) => {
    await apiRequest('/listings', { method: 'POST', body });
    setCreated(true);
    // A new key remounts the form, which clears every field.
    setCreatedCount((count) => count + 1);
  };

  return (
    <main className="auth-page">
      <section className="form-card" aria-labelledby="listing-title">
        <span className="form-kicker">New listing</span>
        <h2 id="listing-title">Create a listing</h2>
        <p className="form-subtitle">
          Your listing is saved as Available and linked to your account.
        </p>

        {created && (
          <div className="alert" role="status">
            Listing created. <Link to="/listings">View all listings</Link>
          </div>
        )}

        <ListingForm
          key={createdCount}
          submitLabel="Create listing"
          fallbackError="The listing could not be created."
          onAttempt={() => setCreated(false)}
          onSubmit={handleSubmit}
        />
      </section>
    </main>
  );
}
