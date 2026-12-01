import { useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';

interface ListingRequestFormProps {
  listingId: string;
}

export function ListingRequestForm({ listingId }: ListingRequestFormProps) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError('Write a message to the owner.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest(`/listings/${encodeURIComponent(listingId)}/requests`, {
        method: 'POST',
        body: JSON.stringify({ message: trimmedMessage }),
      });
      setIsSubmitted(true);
      setMessage('');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Your request could not be sent.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="listing-request-sent" role="status">
        <strong>Request sent.</strong>
        <p>The owner can now see your message.</p>
      </div>
    );
  }

  return (
    <section
      className="listing-request-form"
      aria-labelledby="listing-request-title"
    >
      <h2 id="listing-request-title">Request this item</h2>
      <p>Send the owner a short message about why you’d like it.</p>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="listing-request-message">Message</label>
        <textarea
          id="listing-request-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={1000}
          rows={4}
          required
          placeholder="Hi! I’m interested — when could I pick it up?"
        />
        <small className="field-hint">Up to 1000 characters.</small>

        <button
          className="button button-small"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Sending…' : 'Send request'}
        </button>
      </form>
    </section>
  );
}
