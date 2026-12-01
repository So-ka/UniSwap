import { useState, type ChangeEvent, type FormEvent } from 'react';
import { resolveApiUrl } from '../api/client';
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
} from '../listings/listingOptions';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export interface ListingFormValues {
  title: string;
  description: string;
  category: string;
  condition: string;
  isFree: boolean;
  exchangeFor: string;
}

const EMPTY_VALUES: ListingFormValues = {
  title: '',
  description: '',
  category: '',
  condition: '',
  isFree: true,
  exchangeFor: '',
};

interface ListingFormProps {
  initialValues?: ListingFormValues;
  currentPhotoUrl?: string | null;
  submitLabel: string;
  fallbackError: string;
  onAttempt?: () => void;
  onSubmit: (body: FormData) => Promise<void>;
}

export function ListingForm({
  initialValues = EMPTY_VALUES,
  currentPhotoUrl = null,
  submitLabel,
  fallbackError,
  onAttempt,
  onSubmit,
}: ListingFormProps) {
  const [title, setTitle] = useState(initialValues.title);
  const [description, setDescription] = useState(initialValues.description);
  const [category, setCategory] = useState(initialValues.category);
  const [condition, setCondition] = useState(initialValues.condition);
  const [isFree, setIsFree] = useState(initialValues.isFree);
  const [exchangeFor, setExchangeFor] = useState(initialValues.exchangeFor);
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setError('');

    if (file && !PHOTO_TYPES.includes(file.type)) {
      setError('Photo must be a JPG, PNG or WebP image.');
      event.target.value = '';
      setPhoto(null);
      return;
    }
    if (file && file.size > MAX_PHOTO_BYTES) {
      setError('Photo must be 2 MB or smaller.');
      event.target.value = '';
      setPhoto(null);
      return;
    }

    setPhoto(file);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    onAttempt?.();

    if (!title.trim()) return setError('Title is required.');
    if (!description.trim()) return setError('Description is required.');
    if (!category) return setError('Choose a category.');
    if (!condition) return setError('Choose a condition.');
    if (!isFree && !exchangeFor.trim()) {
      return setError('Describe what you want in exchange.');
    }

    const body = new FormData();
    body.append('title', title.trim());
    body.append('description', description.trim());
    body.append('category', category);
    body.append('condition', condition);
    body.append('isFree', String(isFree));
    if (!isFree) body.append('exchangeFor', exchangeFor.trim());
    if (photo) body.append('photo', photo);
    else if (removePhoto) body.append('removePhoto', 'true');

    setIsSubmitting(true);
    try {
      await onSubmit(body);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : fallbackError,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {error && <div className="alert" role="alert">{error}</div>}

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="listing-title-input">Title</label>
        <input
          id="listing-title-input"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
          placeholder="Statistics textbook"
        />

        <label htmlFor="listing-description">Description</label>
        <textarea
          id="listing-description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          rows={4}
          required
          placeholder="Condition, edition, pickup details…"
        />

        <label htmlFor="listing-category">Category</label>
        <select
          id="listing-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          required
        >
          <option value="">Select a category</option>
          {LISTING_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <label htmlFor="listing-condition">Condition</label>
        <select
          id="listing-condition"
          value={condition}
          onChange={(event) => setCondition(event.target.value)}
          required
        >
          <option value="">Select a condition</option>
          {LISTING_CONDITIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>

        <label htmlFor="listing-free">
          <input
            id="listing-free"
            type="checkbox"
            checked={isFree}
            onChange={(event) => setIsFree(event.target.checked)}
          />{' '}
          Free to take
        </label>

        {!isFree && (
          <>
            <label htmlFor="listing-exchange">Exchange for</label>
            <input
              id="listing-exchange"
              type="text"
              value={exchangeFor}
              onChange={(event) => setExchangeFor(event.target.value)}
              maxLength={200}
              required
              placeholder="What would you like in return?"
            />
          </>
        )}

        {currentPhotoUrl && !photo && (
          <>
            {!removePhoto && (
              <img
                className="listing-form-photo"
                src={resolveApiUrl(currentPhotoUrl)}
                alt="Current listing photo"
              />
            )}
            <label htmlFor="listing-remove-photo">
              <input
                id="listing-remove-photo"
                type="checkbox"
                checked={removePhoto}
                onChange={(event) => setRemovePhoto(event.target.checked)}
              />{' '}
              Remove current photo
            </label>
          </>
        )}

        <label htmlFor="listing-photo">
          {currentPhotoUrl ? 'Replace photo (optional)' : 'Photo (optional)'}
        </label>
        <input
          id="listing-photo"
          type="file"
          accept={PHOTO_TYPES.join(',')}
          onChange={handlePhoto}
        />
        <small className="field-hint">JPG, PNG or WebP, up to 2 MB.</small>

        <button className="button button-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
      </form>
    </>
  );
}
