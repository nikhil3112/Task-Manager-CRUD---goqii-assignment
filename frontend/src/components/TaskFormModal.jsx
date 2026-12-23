import { useEffect, useState } from 'react';

export default function TaskFormModal({
  isOpen,
  task,
  isAdmin,
  users,
  defaultUserId,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    due_date: '',
    user_id: '',
  });
  const [errors, setErrors] = useState({});
  const [generalError, setGeneralError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    setForm({
      title: task?.title || '',
      description: task?.description || '',
      status: task?.status || 'todo',
      priority: task?.priority || 'medium',
      due_date: task?.due_date || '',
      user_id: task?.user_id ? String(task.user_id) : String(defaultUserId || ''),
    });
    setErrors({});
    setGeneralError('');
  }, [isOpen, task, defaultUserId]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      nextErrors.title = 'Title is required.';
    } else if (trimmedTitle.length < 2) {
      nextErrors.title = 'Title must be at least 2 characters.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    setGeneralError('');

    const payload = {
      title: form.title.trim(),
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
      onClose();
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
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-header">
          <h2>{task ? 'Edit Task' : 'New Task'}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {generalError && (
          <div className="alert alert-error">
            <span>{generalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="task-title">Title *</label>
            <input
              id="task-title"
              name="title"
              type="text"
              className="form-control"
              value={form.title}
              onChange={handleChange}
              maxLength={150}
              placeholder="e.g. Fix pagination query"
            />
            {errors.title && <div className="field-error">{errors.title}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="task-description">Description</label>
            <textarea
              id="task-description"
              name="description"
              className="form-control"
              value={form.description}
              onChange={handleChange}
              placeholder="Optional notes or acceptance criteria"
            />
            {errors.description && <div className="field-error">{errors.description}</div>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="task-status">Status</label>
              <select
                id="task-status"
                name="status"
                className="form-control"
                value={form.status}
                onChange={handleChange}
              >
                <option value="todo">Todo</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
              {errors.status && <div className="field-error">{errors.status}</div>}
            </div>

            <div className="form-group">
              <label htmlFor="task-priority">Priority</label>
              <select
                id="task-priority"
                name="priority"
                className="form-control"
                value={form.priority}
                onChange={handleChange}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              {errors.priority && <div className="field-error">{errors.priority}</div>}
            </div>
          </div>

          <div className={isAdmin && users.length > 0 ? 'form-row' : ''}>
            <div className="form-group">
              <label htmlFor="task-due-date">Due Date</label>
              <input
                id="task-due-date"
                name="due_date"
                type="date"
                className="form-control"
                value={form.due_date}
                onChange={handleChange}
              />
              {errors.due_date && <div className="field-error">{errors.due_date}</div>}
            </div>

            {isAdmin && users.length > 0 && (
              <div className="form-group">
                <label htmlFor="task-owner">Assign To</label>
                <select
                  id="task-owner"
                  name="user_id"
                  className="form-control"
                  value={form.user_id}
                  onChange={handleChange}
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
                {errors.user_id && <div className="field-error">{errors.user_id}</div>}
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : task ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
