import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <nav className="navbar navbar-expand navbar-light bg-white border-bottom mb-4">
      <div className="container app-container">
        <div className="d-flex align-items-center gap-4">
          <span className="navbar-brand fw-semibold mb-0 fs-6">Task Manager</span>
          <ul className="navbar-nav flex-row gap-3">
            <li className="nav-item">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `nav-link px-1 ${isActive ? 'active fw-semibold text-primary' : ''}`
                }
              >
                Tasks
              </NavLink>
            </li>
            {isAdmin && (
              <li className="nav-item">
                <NavLink
                  to="/audit-logs"
                  className={({ isActive }) =>
                    `nav-link px-1 ${isActive ? 'active fw-semibold text-primary' : ''}`
                  }
                >
                  Audit Logs
                </NavLink>
              </li>
            )}
          </ul>
        </div>

        <div className="d-flex align-items-center gap-3">
          <span className="text-muted small">
            {user?.name}{' '}
            <span className={`badge ${isAdmin ? 'bg-primary' : 'bg-secondary'}`}>
              {user?.role}
            </span>
          </span>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}
