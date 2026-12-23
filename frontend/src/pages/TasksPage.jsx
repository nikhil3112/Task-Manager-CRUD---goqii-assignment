import { useCallback, useEffect, useState } from 'react';
import http from '../api/http';
import Navbar from '../components/Navbar';
import TaskForm from '../components/TaskForm';
import { useAuth } from '../context/AuthContext';

const PRIORITY_BADGE = {
  low: 'text-bg-light border',
  medium: 'text-bg-warning',
  high: 'text-bg-danger',
};

export default function TasksPage() {
  const { user, isAdmin } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState({ current_page: 1, last_page: 1, total: 0, from: 0, to: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [adminUsers, setAdminUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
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
      .catch(() => {});
  }, [isAdmin]);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const params = { page, per_page: 8 };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      if (searchQuery) params.search = searchQuery;
      if (isAdmin && ownerFilter) params.user_id = ownerFilter;

      const res = await http.get('/tasks', { params });
      setTasks(res.data?.data || []);
      setMeta(res.data?.meta || { current_page: 1, last_page: 1, total: 0, from: 0, to: 0 });
    } catch (err) {
      if (err?.name !== 'CanceledError') {
        setError(err.response?.data?.message || 'Failed to load tasks.');
      }
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, priorityFilter, searchQuery, isAdmin, ownerFilter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleOpenCreate = () => {
    setEditingTask(null);
    setShowForm(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveTask = async (payload, taskId) => {
    if (taskId) {
      await http.put(`/tasks/${taskId}`, payload);
    } else {
      await http.post('/tasks', payload);
    }
    setShowForm(false);
    setEditingTask(null);
    await fetchTasks();
  };

  const handleQuickStatus = async (task, nextStatus) => {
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
      setError(err.response?.data?.message || 'Could not update status.');
    }
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;

    setError('');
    try {
      await http.delete(`/tasks/${task.id}`);
      if (tasks.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        await fetchTasks();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete task.');
    }
  };

  const handleResetFilters = () => {
    setStatusFilter('');
    setPriorityFilter('');
    setOwnerFilter('');
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  };

  const hasFilters = Boolean(statusFilter || priorityFilter || ownerFilter || searchQuery);

  return (
    <>
      <Navbar />

      <div className="container app-container pb-5">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">{isAdmin ? 'All Tasks' : 'My Tasks'}</h5>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleOpenCreate}>
            + Add Task
          </button>
        </div>

        {showForm && (
          <TaskForm
            key={editingTask?.id ?? 'new'}
            task={editingTask}
            isAdmin={isAdmin}
            users={adminUsers}
            defaultUserId={user?.id}
            onCancel={() => {
              setShowForm(false);
              setEditingTask(null);
            }}
            onSave={handleSaveTask}
          />
        )}

        <div className="card mb-3">
          <div className="card-body py-2">
            <div className="row g-2 align-items-center">
              <div className="col-sm-3 col-md-2">
                <select
                  className="form-select form-select-sm"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="todo">Todo</option>
                  <option value="in-progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div className="col-sm-3 col-md-2">
                <select
                  className="form-select form-select-sm"
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="col-sm-6 col-md-4">
                <input
                  type="search"
                  className="form-control form-control-sm"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search tasks..."
                />
              </div>

              {isAdmin && (
                <div className="col-sm-6 col-md-3">
                  <select
                    className="form-select form-select-sm"
                    aria-label="Filter by owner"
                    value={ownerFilter}
                    onChange={(e) => {
                      setOwnerFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All Users</option>
                    {adminUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.task_counts?.total ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {hasFilters && (
                <div className="col-auto">
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-decoration-none p-0"
                    onClick={handleResetFilters}
                  >
                    Reset
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger alert-dismissible py-2" role="alert">
            {error}
            <button type="button" className="btn-close btn-sm py-2" onClick={() => setError('')} />
          </div>
        )}

        <div className="card">
          <div className="table-responsive">
            {loading ? (
              <div className="p-4 text-center text-muted">Loading tasks...</div>
            ) : tasks.length === 0 ? (
              <div className="p-4 text-center text-muted">No tasks found.</div>
            ) : (
              <table className="table table-bordered table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Task</th>
                    <th style={{ width: '140px' }}>Status</th>
                    <th style={{ width: '95px' }}>Priority</th>
                    <th style={{ width: '115px' }}>Due Date</th>
                    {isAdmin && <th style={{ width: '160px' }}>Owner</th>}
                    <th style={{ width: '130px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((task) => (
                    <tr key={task.id}>
                      <td>
                        <div className="fw-medium">{task.title}</div>
                        {task.description && (
                          <div className="text-muted small task-desc-preview" title={task.description}>
                            {task.description}
                          </div>
                        )}
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={task.status}
                          onChange={(e) => handleQuickStatus(task, e.target.value)}
                          aria-label={`Status for ${task.title}`}
                        >
                          <option value="todo">Todo</option>
                          <option value="in-progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      <td>
                        <span className={`badge text-capitalize ${PRIORITY_BADGE[task.priority]}`}>
                          {task.priority}
                        </span>
                      </td>
                      <td className="text-nowrap">{task.due_date || '-'}</td>
                      {isAdmin && (
                        <td>
                          <div>{task.owner?.name || `User #${task.user_id}`}</div>
                          {task.owner?.email && (
                            <div className="text-muted small">{task.owner.email}</div>
                          )}
                        </td>
                      )}
                      <td>
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => handleOpenEdit(task)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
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
        </div>

        {!loading && meta.total > 0 && (
          <div className="d-flex justify-content-between align-items-center mt-3 small text-muted">
            <span>
              Showing {meta.from || 0}-{meta.to || 0} of {meta.total} tasks
            </span>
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
