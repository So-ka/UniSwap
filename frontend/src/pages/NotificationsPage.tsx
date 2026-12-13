import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useNotifications,
  type AppNotification,
} from '../notifications/NotificationsContext';

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }

  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function notificationLink(notification: AppNotification): {
  label: string;
  to: string;
} | null {
  if (!notification.listingId) {
    return null;
  }

  if (notification.type === 'NEW_REQUEST') {
    return {
      label: 'View requests',
      to: `/listings/${notification.listingId}/requests`,
    };
  }

  return {
    label: 'View listing',
    to: `/listings/${notification.listingId}`,
  };
}

export function NotificationsPage() {
  const {
    items,
    unreadCount,
    isLoading,
    error,
    refresh,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const [markingId, setMarkingId] = useState('');
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleMarkAsRead = async (id: string) => {
    setMarkingId(id);
    await markAsRead(id);
    setMarkingId('');
  };

  const handleMarkAllAsRead = async () => {
    setIsMarkingAll(true);
    await markAllAsRead();
    setIsMarkingAll(false);
  };

  return (
    <main className="notifications-page">
      <section
        className="notifications-panel"
        aria-labelledby="notifications-title"
      >
        <div className="notifications-heading">
          <div>
            <span className="eyebrow">Your inbox</span>
            <h1 id="notifications-title">Notifications</h1>
            <p className="notifications-intro">
              {unreadCount === 0
                ? 'You are all caught up.'
                : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.`}
            </p>
          </div>
          <button
            className="button button-small button-ghost"
            type="button"
            onClick={handleMarkAllAsRead}
            disabled={isLoading || isMarkingAll || unreadCount === 0}
          >
            {isMarkingAll ? 'Marking…' : 'Mark all as read'}
          </button>
        </div>

        {error && (
          <div className="alert" role="alert">
            {error}
          </div>
        )}

        {isLoading && items.length === 0 && (
          <p aria-live="polite">Loading notifications…</p>
        )}

        {!isLoading && items.length === 0 && (
          <div className="notifications-empty" role="status">
            <p>No notifications yet. New requests and reservation updates will appear here.</p>
          </div>
        )}

        {items.length > 0 && (
          <div className="notifications-list">
            {items.map((notification) => {
              const link = notificationLink(notification);

              return (
                <article
                  className={`notification-card${
                    notification.readAt ? ' notification-read' : ' notification-unread'
                  }`}
                  key={notification.id}
                  aria-label={`${notification.title}${
                    notification.readAt ? '' : ', unread'
                  }`}
                >
                  <header>
                    <div className="notification-card-title">
                      {!notification.readAt && (
                        <span
                          className="notification-dot"
                          aria-hidden="true"
                        />
                      )}
                      <h2>{notification.title}</h2>
                    </div>
                    <time dateTime={notification.createdAt}>
                      {formatDate(notification.createdAt)}
                    </time>
                  </header>

                  <p>{notification.message}</p>

                  <div className="notification-actions">
                    {link && (
                      <Link className="text-link" to={link.to}>
                        {link.label}
                      </Link>
                    )}
                    {!notification.readAt && (
                      <button
                        className="button button-small button-ghost"
                        type="button"
                        onClick={() => handleMarkAsRead(notification.id)}
                        disabled={markingId === notification.id}
                      >
                        {markingId === notification.id
                          ? 'Marking…'
                          : 'Mark as read'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
