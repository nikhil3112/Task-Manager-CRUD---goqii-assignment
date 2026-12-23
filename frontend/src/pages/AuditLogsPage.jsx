import { useEffect, useState } from 'react';
import http from '../api/http';
import Navbar from '../components/Navbar';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    http
      .get('/admin/audit-logs', { params: { page, per_page: 15 } })
      .then((res) => {
        setLogs(res.data?.data || []);
        setMeta(res.data?.meta || { current_page: 1, last_page: 1, total: 0 });
      })
      .catch((err) => {
        if (err?.name !== 'CanceledError') {
          setError(err.response?.data?.message || 'Failed to load audit logs.');
        }
      })
      .finally(() => setLoading(false));
  }, [page]);

  return (
    <>
      <Navbar />

      <main className="container">
        <div className="page-header">
          <h1>Admin Audit Logs</h1>
        </div>

        {error && (
          <div className="alert alert-error">
            <span>{error}</span>
          </div>
        )}

        <div className="card">
          {loading ? (
            <div className="empty-state">Loading audit logs...</div>
          ) : logs.length === 0 ? (
            <div className="empty-state">No admin actions logged yet.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Task ID</th>
                  <th>Target User</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="muted">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : '—'}
                    </td>
                    <td>{log.admin?.name || `Admin #${log.admin_id}`}</td>
                    <td>
                      <code>{log.action}</code>
                    </td>
                    <td>#{log.task_id ?? '—'}</td>
                    <td>{log.target_user?.name || `User #${log.target_user_id ?? '—'}`}</td>
                    <td>
                      <code className="muted">{JSON.stringify(log.changes)}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!loading && meta.total > 0 && (
          <div className="pagination">
            <span>Total entries: {meta.total}</span>
            <div className="pagination-buttons">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span>
                Page {meta.current_page} of {meta.last_page}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
