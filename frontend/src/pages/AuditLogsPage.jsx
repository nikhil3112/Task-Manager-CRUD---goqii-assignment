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

      <div className="container app-container pb-5">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">Admin Audit Logs</h5>
        </div>

        {error && <div className="alert alert-danger py-2">{error}</div>}

        <div className="card">
          <div className="table-responsive">
            {loading ? (
              <div className="p-4 text-center text-muted">Loading logs...</div>
            ) : logs.length === 0 ? (
              <div className="p-4 text-center text-muted">No admin actions recorded yet.</div>
            ) : (
              <table className="table table-bordered table-sm align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Time</th>
                    <th>Admin</th>
                    <th>Action</th>
                    <th>Task ID</th>
                    <th>Target User</th>
                    <th>Changes</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="text-muted small text-nowrap">
                        {log.created_at ? new Date(log.created_at).toLocaleString() : '-'}
                      </td>
                      <td>{log.admin?.name || `Admin #${log.admin_id}`}</td>
                      <td>
                        <code>{log.action}</code>
                      </td>
                      <td>#{log.task_id ?? '-'}</td>
                      <td>{log.target_user?.name || `User #${log.target_user_id ?? '-'}`}</td>
                      <td>
                        <code className="small text-muted">{JSON.stringify(log.changes)}</code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {!loading && meta.total > 0 && (
          <div className="d-flex justify-content-between align-items-center mt-3 small text-muted">
            <span>Total entries: {meta.total}</span>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </button>
              <span>
                Page {meta.current_page} / {meta.last_page}
              </span>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
