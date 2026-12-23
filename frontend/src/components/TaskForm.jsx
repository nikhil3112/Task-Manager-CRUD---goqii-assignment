import { useState } from 'react';

export default function TaskForm({ task, isAdmin, users, defaultUserId, onCancel, onSave }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'todo',
    priority: task?.priority || 'medium',
    due_date: task?.due_date || '',
    user_id: task?.user_id ? String(task.user_id) : String(defaultUserId || ''),
  });
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const title = form.title.trim();

    if (!title) {
      setErrors({ title: 'Title is required.' });
      return;
    }
    if (title.length < 2) {
      setErrors({ title: 'Title must be at least 2 characters.' });
      return;
    }

    setSubmitting(true);
    setGeneralError('');

    const payload = {
      title,
      description: form.description.trim() || null,
      status: form.status,
      priority: form.priority,
      due_date: form.due_date || null,
    };

    if (isAdmin && form.user_id) {
      payload.user_id = Number(form.user_id);
    }

    try {
      await onSave(payload, task?.id);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 422 && data?.errors) {
        const mapped = {};
        for (const [key, messages] of Object.entries(data.errors)) {
          mapped[key] = Array.isArray(messages) ? messages[0] : messages;
        }
        setErrors(mapped);
      } else {
        setGeneralError(data?.message || 'Unable to save task.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card mb-3">
      <div className="card-header bg-white d-flex justify-content-between align-items-center py-2">
        <span className="fw-semibold">{task ? `Edit Task #${task.id}` : 'Add New Task'}</span>
        <button type="button" className="btn btn-sm btn-link text-secondary p-0" onClick={onCancel}>
          Cancel
        </button>
      </div>

      <div className="card-body">
        {generalError && <div className="alert alert-danger py-2">{generalError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="task-title" className="form-label mb-1">
                Title <span className="text-danger">*</span>
              </label>
              <input
                id="task-title"
                name="title"
                type="text"
                className={`form-control form-control-sm ${errors.title ? 'is-invalid' : ''}`}
                value={form.title}
                onChange={handleChange}
                maxLength={150}
                placeholder="Enter task title"
              />
              {errors.title && <div className="invalid-feedback">{errors.title}</div>}
            </div>

            <div className="col-md-3">
              <label htmlFor="task-status" className="form-label mb-1">
                Status
              </label>
              <select
                id="task-status"
                name="status"
                className={`form-select form-select-sm ${errors.status ? 'is-invalid' : ''}`}
                value={form.status}
                onChange={handleChange}
              >
                <option value="todo">Todo</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
              {errors.status && <div className="invalid-feedback">{errors.status}</div>}
            </div>

            <div className="col-md-3">
              <label htmlFor="task-priority" className="form-label mb-1">
                Priority
              </label>
              <select
                id="task-priority"
                name="priority"
                className={`form-select form-select-sm ${errors.priority ? 'is-invalid' : ''}`}
                value={form.priority}
                onChange={handleChange}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              {errors.priority && <div className="invalid-feedback">{errors.priority}</div>}
            </div>

            <div className="col-md-4">
              <label htmlFor="task-due-date" className="form-label mb-1">
                Due Date
              </label>
              <input
                id="task-due-date"
                name="due_date"
                type="date"
                className={`form-control form-control-sm ${errors.due_date ? 'is-invalid' : ''}`}
                value={form.due_date}
                onChange={handleChange}
              />
              {errors.due_date && <div className="invalid-feedback">{errors.due_date}</div>}
            </div>

            {isAdmin && users.length > 0 && (
              <div className="col-md-4">
                <label htmlFor="task-owner" className="form-label mb-1">
                  Assign To
                </label>
                <select
                  id="task-owner"
                  name="user_id"
                  className={`form-select form-select-sm ${errors.user_id ? 'is-invalid' : ''}`}
                  value={form.user_id}
                  onChange={handleChange}
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
                {errors.user_id && <div className="invalid-feedback">{errors.user_id}</div>}
              </div>
            )}

            <div className="col-12">
              <label htmlFor="task-description" className="form-label mb-1">
                Description
              </label>
              <textarea
                id="task-description"
                name="description"
                rows="2"
                className={`form-control form-control-sm ${errors.description ? 'is-invalid' : ''}`}
                value={form.description}
                onChange={handleChange}
                placeholder="Optional description"
              />
              {errors.description && <div className="invalid-feedback">{errors.description}</div>}
            </div>
          </div>

          <div className="mt-3 d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? 'Saving...' : task ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
