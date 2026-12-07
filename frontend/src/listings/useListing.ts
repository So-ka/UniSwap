import { useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../api/client';

export interface ListingDetail {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  photoUrl: string | null;
  isFree: boolean;
  exchangeFor: string | null;
  status: string;
  reservationExpiresAt: string | null;
  createdAt: string;
}

interface ListingDetailResponse {
  listing: ListingDetail;
}

export function useListing(id: string | undefined) {
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError('');
    setIsNotFound(false);

    apiRequest<ListingDetailResponse>(
      `/listings/${encodeURIComponent(id ?? '')}`,
    )
      .then((result) => {
        if (!cancelled) setListing(result.listing);
      })
      .catch((requestError: unknown) => {
        if (cancelled) return;

        if (requestError instanceof ApiError && requestError.status === 404) {
          setIsNotFound(true);
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : 'The listing could not be loaded.',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return { listing, error, isNotFound, isLoading };
}
