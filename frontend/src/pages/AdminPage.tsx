import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';

interface AdminReport {
  id: string;
  reason: string;
  createdAt: string;
  reporter: { id: string; name: string };
  listing: { id: string; title: string; status: string };
  owner: { id: string; name: string; email: string; isSuspended: boolean };
}

interface ModerationAction {
  id: string;
  action: 'REMOVE_LISTING' | 'SUSPEND_ACCOUNT' | 'DISMISS_REPORT';
  adminName: string;
  targetUserName: string;
  listingTitle: string | null;
  reportReason: string;
  createdAt: string;
}

type ReportAction = 'remove-listing' | 'suspend-owner' | 'dismiss';

const ACTION_LABELS: Record<ModerationAction['action'], string> = {
  REMOVE_LISTING: 'Removed listing',
  SUSPEND_ACCOUNT: 'Suspended account',
  DISMISS_REPORT: 'Dismissed report',
};

function formatDateTime(value: string): string {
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

export function AdminPage() {
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [actions, setActions] = useState<ModerationAction[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    const [pending, log] = await Promise.all([
      apiRequest<{ items: AdminReport[] }>('/admin/reports'),
      apiRequest<{ items: ModerationAction[] }>('/admin/actions'),
    ]);
    setReports(pending.items);
    setActions(log.items);
  }, []);

  useEffect(() => {
    load().catch((requestError: unknown) => {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'The reports could not be loaded.',
      );
    });
  }, [load]);

  const handleAction = async (
    report: AdminReport,
    action: ReportAction,
    confirmation: string | null,
    done: string,
  ) => {
    if (confirmation && !window.confirm(confirmation)) {
      return;
    }

    setError('');
    setNotice('');
    setBusyId(report.id);
    try {
      await apiRequest(`/admin/reports/${encodeURIComponent(report.id)}/${action}`, {
        method: 'POST',
      });
      setNotice(done);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'The action could not be completed.',
      );
    }

    try {
      await load();
    } catch {
      // The list stays as it was; the error above already explains what failed.
    } finally {
      setBusyId('');
    }
  };

  return (
    <main className="admin-page">
      <section className="admin-panel" aria-labelledby="admin-reports-title">
        <span className="eyebrow">Moderation</span>
        <h1 id="admin-reports-title">Reports waiting for review</h1>

        {error && <div className="alert" role="alert">{error}</div>}
        {notice && <div className="admin-notice" role="status">{notice}</div>}
        {!reports && !error && <p aria-live="polite">Loading reports…</p>}

        {reports && reports.length === 0 && (
          <p className="admin-empty" role="status">
            No reports are waiting. Nice and quiet.
          </p>
        )}

        {reports && reports.length > 0 && (
          <ul className="admin-report-list">
            {reports.map((report) => (
              <li className="admin-report" key={report.id}>
                <div className="admin-report-head">
                  <Link
                    className="text-link"
                    to={`/listings/${report.listing.id}`}
                  >
                    {report.listing.title}
                  </Link>
                  <span className="admin-report-date">
                    {formatDateTime(report.createdAt)}
                  </span>
                </div>

                <p className="admin-report-reason">“{report.reason}”</p>

                <dl className="admin-report-meta">
                  <div>
                    <dt>Reported by</dt>
                    <dd>{report.reporter.name}</dd>
                  </div>
                  <div>
                    <dt>Listing owner</dt>
                    <dd>
                      {report.owner.name} ({report.owner.email})
                      {report.owner.isSuspended && ' · suspended'}
                    </dd>
                  </div>
                </dl>

                <div className="admin-report-actions">
                  <button
                    className="button button-small button-ghost button-danger"
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() =>
                      handleAction(
                        report,
                        'remove-listing',
                        `Remove "${report.listing.title}"? The listing and its photo are deleted. This can’t be undone.`,
                        'Listing removed.',
                      )
                    }
                  >
                    Remove listing
                  </button>
                  <button
                    className="button button-small button-ghost button-danger"
                    type="button"
                    disabled={busyId === report.id || report.owner.isSuspended}
                    onClick={() =>
                      handleAction(
                        report,
                        'suspend-owner',
                        `Suspend ${report.owner.name}? They will be logged out and can’t log in again.`,
                        'Account suspended.',
                      )
                    }
                  >
                    Suspend account
                  </button>
                  <button
                    className="button button-small button-ghost"
                    type="button"
                    disabled={busyId === report.id}
                    onClick={() =>
                      handleAction(report, 'dismiss', null, 'Report dismissed.')
                    }
                  >
                    Dismiss report
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-panel" aria-labelledby="admin-log-title">
        <h2 id="admin-log-title">Recent actions</h2>

        {actions.length === 0 ? (
          <p className="admin-empty">No actions recorded yet.</p>
        ) : (
          <ul className="admin-log">
            {actions.map((entry) => (
              <li key={entry.id}>
                <strong>{ACTION_LABELS[entry.action]}</strong>
                {entry.listingTitle && <> “{entry.listingTitle}”</>} · owner{' '}
                {entry.targetUserName} · by {entry.adminName}
                <span className="admin-report-date">
                  {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
