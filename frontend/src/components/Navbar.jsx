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
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <span className="brand">Task Manager</span>
          <nav className="nav-links">
            <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              Tasks
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/audit-logs"
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                Audit Logs
              </NavLink>
            )}
          </nav>
        </div>

        <div className="navbar-right">
          <span className="user-info">
            {user?.name}
            <span className={`role-badge ${isAdmin ? 'admin' : ''}`}>{user?.role}</span>
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
