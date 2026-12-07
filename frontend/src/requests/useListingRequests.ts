import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export interface ListingRequest {
  id: string;
  listingId: string;
  requesterId: string;
  requesterName: string;
  contactEmail: string | null;
  message: string;
  status: string;
  expiresAt: string | null;
  createdAt: string;
}

interface ListingRequestsResponse {
  items: ListingRequest[];
}

interface AcceptListingRequestResponse {
  request: ListingRequest;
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

  const accept = useCallback(
    async (requestId: string): Promise<ListingRequest> => {
      const result = await apiRequest<AcceptListingRequestResponse>(
        `/listings/${encodeURIComponent(id ?? '')}/requests/${encodeURIComponent(requestId)}/accept`,
        { method: 'POST' },
      );

      setItems((current) =>
        current?.map((item) => {
          if (item.id === result.request.id) return result.request;
          if (item.status === 'PENDING') {
            return { ...item, status: 'DECLINED' };
          }
          return item;
        }) ?? null,
      );

      return result.request;
    },
    [id],
  );

  return { items, error, isLoading, accept };
}
