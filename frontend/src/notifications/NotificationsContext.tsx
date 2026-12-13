import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export type NotificationType =
  | 'NEW_REQUEST'
  | 'REQUEST_ACCEPTED'
  | 'REQUEST_DECLINED'
  | 'RESERVATION_CANCELLED';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  listingId: string | null;
  requestId: string | null;
  readAt: string | null;
  createdAt: string;
}

interface NotificationListResponse {
  items: AppNotification[];
  unreadCount: number;
}

interface MarkNotificationReadResponse {
  notification: AppNotification;
  unreadCount: number;
}

interface MarkAllNotificationsReadResponse {
  markedCount: number;
  unreadCount: number;
}

interface NotificationsContextValue {
  items: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  error: string;
  refresh(): Promise<void>;
  markAsRead(id: string): Promise<void>;
  markAllAsRead(): Promise<void>;
}

const NOTIFICATIONS_REFRESH_MS = 30_000;

const NotificationsContext = createContext<
  NotificationsContextValue | undefined
>(undefined);

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function NotificationsProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!user) {
      setItems([]);
      setUnreadCount(0);
      setError('');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiRequest<NotificationListResponse>(
        '/notifications',
      );
      setItems(response.items);
      setUnreadCount(response.unreadCount);
      setError('');
    } catch (requestError) {
      setError(errorMessage(requestError, 'Notifications could not be loaded.'));
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();

    if (!user) return;

    const interval = window.setInterval(() => {
      void refresh();
    }, NOTIFICATIONS_REFRESH_MS);
    const handleFocus = () => {
      void refresh();
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [refresh, user]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      const response = await apiRequest<MarkNotificationReadResponse>(
        `/notifications/${encodeURIComponent(id)}/read`,
        { method: 'POST' },
      );

      setItems((current) =>
        current.map((item) =>
          item.id === response.notification.id ? response.notification : item,
        ),
      );
      setUnreadCount(response.unreadCount);
      setError('');
    } catch (requestError) {
      setError(
        errorMessage(requestError, 'The notification could not be marked read.'),
      );
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      const response = await apiRequest<MarkAllNotificationsReadResponse>(
        '/notifications/read-all',
        { method: 'POST' },
      );

      const readAt = new Date().toISOString();
      setItems((current) =>
        current.map((item) =>
          item.readAt ? item : { ...item, readAt },
        ),
      );
      setUnreadCount(response.unreadCount);
      setError('');
    } catch (requestError) {
      setError(
        errorMessage(
          requestError,
          'Notifications could not be marked as read.',
        ),
      );
    }
  }, []);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      items,
      unreadCount,
      isLoading,
      error,
      refresh,
      markAsRead,
      markAllAsRead,
    }),
    [error, isLoading, items, markAllAsRead, markAsRead, refresh, unreadCount],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext);

  if (!context) {
    throw new Error('useNotifications must be used inside NotificationsProvider.');
  }

  return context;
}
