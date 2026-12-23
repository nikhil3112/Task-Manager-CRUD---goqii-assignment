import { useCallback, useEffect, useState } from 'react';
import http from '../api/http';
import Navbar from '../components/Navbar';
import TaskFormModal from '../components/TaskFormModal';
import { useAuth } from '../context/AuthContext';

const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'done', label: 'Done' },
];

export default function TasksPage() {
  const { user, isAdmin } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0, from: 0, to: 0 });
  const [summary, setSummary] = useState({ total: 0, todo: 0, 'in-progress': 0, done: 0 });

  const [statusFilter, setStatusFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [adminUsers, setAdminUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!isAdmin) return;

    http
      .get('/admin/users')
      .then((res) => setAdminUsers(res.data?.data || []))
      .catch(() => {
        // Non-blocking: task table still works even if user filter list fails.
      });
  }, [isAdmin]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = {
        page,
        per_page: 8,
      };
      if (statusFilter) params.status = statusFilter;
      if (searchQuery) params.search = searchQuery;
      if (isAdmin && ownerFilter) params.user_id = ownerFilter;

      const res = await http.get('/tasks', { params });
      setTasks(res.data?.data || []);
      setMeta(res.data?.meta || { current_page: 1, last_page: 1, total: 0 });
      setSummary(res.data?.summary || { total: 0, todo: 0, 'in-progress': 0, done: 0 });
    } catch (err) {
      if (err?.name !== 'CanceledError') {
        setError(err.response?.data?.message || 'Failed to load tasks.');
      }
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, searchQuery, isAdmin, ownerFilter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleStatusTab = (value) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleOwnerChange = (e) => {
    setOwnerFilter(e.target.value);
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleSaveTask = async (payload, taskId) => {
    if (taskId) {
      await http.put(`/tasks/${taskId}`, payload);
    } else {
      await http.post('/tasks', payload);
    }
    await fetchTasks();
  };

  const handleQuickStatusChange = async (task, nextStatus) => {
    const previousStatus = task.status;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item))
    );

    try {
      await http.patch(`/tasks/${task.id}`, { status: nextStatus });
      await fetchTasks();
    } catch (err) {
      setTasks((prev) =>
        prev.map((item) => (item.id === task.id ? { ...item, status: previousStatus } : item))
      );
      setError(err.response?.data?.message || 'Unable to update task status.');
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;

    setError('');
    try {
      await http.delete(`/tasks/${task.id}`);
      if (tasks.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await fetchTasks();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete task.');
    }
  };

  return (
    <>
      <Navbar />

      <main className="container">
        <div className="page-header">
          <h1>{isAdmin ? 'All Tasks' : 'My Tasks'}</h1>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            + New Task
          </button>
        </div>

        <div className="summary-bar">
          <div className="summary-item">
            Total: <strong>{summary.total}</strong>
          </div>
          <div className="summary-item">
            Todo: <strong>{summary.todo}</strong>
          </div>
          <div className="summary-item">
            In Progress: <strong>{summary['in-progress']}</strong>
          </div>
          <div className="summary-item">
            Done: <strong>{summary.done}</strong>
          </div>
        </div>

        <div className="toolbar">
          <div className="status-tabs">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                className={`tab-btn${statusFilter === opt.value ? ' active' : ''}`}
                onClick={() => handleStatusTab(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="filter-controls">
            <input
              type="search"
              className="form-control"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title..."
            />

            {isAdmin && (
              <select
                className="form-control"
                value={ownerFilter}
                onChange={handleOwnerChange}
                aria-label="Filter by owner"
              >
                <option value="">All Users</option>
                {adminUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.task_counts?.total ?? 0})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {error && (
          <div className="alert alert-error">
            <span>{error}</span>
            <button type="button" className="alert-close" onClick={() => setError('')}>
              x
            </button>
          </div>
        )}

        <div className="card">
          {loading ? (
            <div className="empty-state">Loading tasks...</div>
          ) : tasks.length === 0 ? (
            <div className="empty-state">No tasks found.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Due Date</th>
                  {isAdmin && <th>Owner</th>}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <div className="task-title">{task.title}</div>
                      {task.description && (
                        <div className="task-desc" title={task.description}>
                          {task.description}
                        </div>
                      )}
                    </td>
                    <td>
                      <select
                        className="status-select"
                        value={task.status}
                        onChange={(e) => handleQuickStatusChange(task, e.target.value)}
                        aria-label={`Status for ${task.title}`}
                      >
                        <option value="todo">Todo</option>
                        <option value="in-progress">In Progress</option>
                        <option value="done">Done</option>
                      </select>
                    </td>
                    <td>
                      <span className={`priority-tag priority-${task.priority}`}>
                        {task.priority}
                      </span>
                    </td>
                    <td>{task.due_date || <span className="muted">—</span>}</td>
                    {isAdmin && (
                      <td>
                        <div>{task.owner?.name || `User #${task.user_id}`}</div>
                        {task.owner?.email && <div className="muted">{task.owner.email}</div>}
                      </td>
                    )}
                    <td>
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(task)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteTask(task)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!loading && meta.total > 0 && (
          <div className="pagination">
            <span>
              Showing {meta.from || 0}–{meta.to || 0} of {meta.total}
            </span>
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

      <TaskFormModal
        isOpen={modalOpen}
        task={editingTask}
        isAdmin={isAdmin}
        users={adminUsers}
        defaultUserId={user?.id}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTask}
      />
    </>
  );
}
