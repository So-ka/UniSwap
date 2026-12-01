import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export interface ListingRequest {
  id: string;
  listingId: string;
  requesterId: string;
  requesterName: string;
  message: string;
  status: string;
  createdAt: string;
}

interface ListingRequestsResponse {
  items: ListingRequest[];
}

export function useListingRequests(id: string | undefined) {
  const [items, setItems] = useState<ListingRequest[] | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError('');
    setItems(null);

    apiRequest<ListingRequestsResponse>(
      `/listings/${encodeURIComponent(id ?? '')}/requests`,
    )
      .then((result) => {
        if (!cancelled) setItems(result.items);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Requests could not be loaded.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  return { items, error, isLoading };
}
