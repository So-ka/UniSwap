import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

export interface ContactDetails {
  name: string;
  email: string;
}

interface ListingContactResponse {
  contact: ContactDetails;
}

export function useListingContact(
  id: string | undefined,
  enabled: boolean,
) {
  const [contact, setContact] = useState<ContactDetails | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setContact(null);

    if (!enabled || !id) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    apiRequest<ListingContactResponse>(
      `/listings/${encodeURIComponent(id)}/contact`,
    )
      .then((result) => {
        if (!cancelled) setContact(result.contact);
      })
      .catch(() => {
        // Contact details are intentionally unavailable until a request is
        // accepted, so an error here simply means "show nothing".
        if (!cancelled) setContact(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, id]);

  return { contact, isLoading };
}
