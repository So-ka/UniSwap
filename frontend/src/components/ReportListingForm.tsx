import { useState, type FormEvent } from 'react';
import { apiRequest } from '../api/client';

interface ReportListingFormProps {
  listingId: string;
}

export function ReportListingForm({ listingId }: ReportListingFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setError('Tell us why you are reporting this listing.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest(`/listings/${encodeURIComponent(listingId)}/reports`, {
        method: 'POST',
        body: JSON.stringify({ reason: trimmedReason }),
      });
      setIsSubmitted(true);
      setReason('');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Your report could not be sent.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="listing-request-sent" role="status">
        <strong>Report sent.</strong>
        <p>Thank you. A moderator will review this listing.</p>
      </div>
    );
  }

  if (!isOpen) {
    return (
      <div className="listing-report-toggle">
        <button
          className="button button-small button-ghost"
          type="button"
          onClick={() => setIsOpen(true)}
        >
          Report this listing
        </button>
      </div>
    );
  }

  return (
    <section
      className="listing-request-form"
      aria-labelledby="listing-report-title"
    >
      <h2 id="listing-report-title">Report this listing</h2>
      <p>Tell us what is wrong. You can report a listing only once.</p>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="listing-report-reason">Reason</label>
        <textarea
          id="listing-report-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          rows={4}
          required
          placeholder="For example: this item is not what the photo shows."
        />
        <small className="field-hint">Up to 500 characters.</small>

        <div className="listing-report-actions">
          <button
            className="button button-small"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sending…' : 'Send report'}
          </button>
          <button
            className="button button-small button-ghost"
            type="button"
            onClick={() => setIsOpen(false)}
            disabled={isSubmitting}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
