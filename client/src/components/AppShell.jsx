import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import BrandMark from './BrandMark';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/transactions', label: 'Transactions', icon: 'receipt_long' },
  { to: '/categories', label: 'Categories', icon: 'category' },
  { to: '/reports', label: 'Reports', icon: 'bar_chart' },
  { to: '/profile', label: 'Profile / Settings', icon: 'manage_accounts' },
];

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/transactions': 'Transactions',
  '/categories': 'Categories',
  '/reports': 'Reports',
  '/profile': 'Profile / Settings',
};

export default function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const drawerRef = useRef(null);

  const pageTitle = PAGE_TITLES[location.pathname] || 'Pennywise';
  const isNavActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  useEffect(() => {
    apiRequest('/notifications')
      .then((res) => {
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      })
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const closeMenus = () => {
      setNotifOpen(false);
      setProfileOpen(false);
    };
    document.addEventListener('click', closeMenus);
    return () => document.removeEventListener('click', closeMenus);
  }, []);

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/transactions?search=${encodeURIComponent(q)}` : '/transactions');
  };

  const handleToggleNotifications = async (e) => {
    e.stopPropagation();
    const next = !notifOpen;
    setNotifOpen(next);
    setProfileOpen(false);
    if (next && unreadCount > 0) {
      setUnreadCount(0);
      apiRequest('/notifications/read', { method: 'PUT' }).catch(() => {});
    }
  };

  const firstName = (user?.name || 'Alex').split(' ')[0];

  return (
    <div className="min-h-screen flex bg-light-surface">
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 min-h-screen bg-sidebar border-r border-light-outline-variant justify-between">
        <div className="flex flex-col gap-gutter-lg p-gutter-md">
          <Link
            to="/dashboard"
            className="flex items-center gap-gutter-sm px-2 py-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald"
          >
            <BrandMark />
            <span className="font-headline text-title-lg text-light-on-surface">Pennywise</span>
          </Link>

          <nav aria-label="Main navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-state-change ${
                    active
                      ? 'bg-emerald-tint text-light-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Logout Footer */}
        <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm px-2 py-1.5">
            <img
              src={user?.avatarUrl}
              alt={user?.name || 'User'}
              className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0 bg-light-surface-container"
            />
            <div className="min-w-0 flex-1">
              <p className="font-title text-title-md text-light-on-surface truncate">{user?.name}</p>
              <p className="font-body text-label-md text-light-on-surface-variant truncate">{user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-gutter-sm px-3 py-2 rounded-md text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container font-label text-label-lg transition-colors duration-state-change w-full text-left"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">logout</span>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-topbar border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => drawerRef.current?.showModal()}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-DEFAULT text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">menu</span>
            </button>
            <h1 className="font-headline text-headline-md text-light-on-surface">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-gutter-sm md:gap-gutter-md">
            <form onSubmit={handleGlobalSearch} className="hidden sm:flex relative items-center w-56 md:w-72">
              <span
                className="material-symbols-outlined text-lg text-light-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search expenses..."
                aria-label="Search expenses"
                className="w-full pl-9 pr-3 py-1.5 rounded-md bg-light-surface border border-light-outline-variant text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:border-emerald focus:ring-1 focus:ring-emerald focus:outline-none transition-colors duration-state-change"
              />
            </form>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={handleToggleNotifications}
                aria-label="Notifications"
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">notifications</span>
                {unreadCount > 0 && <span className="w-2 h-2 rounded-full bg-emerald absolute top-1.5 right-1.5" />}
              </button>
              {notifOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 mt-2 w-80 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-gutter-md z-30"
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-light-outline-variant">
                    <span className="font-title text-title-md text-light-on-surface">Notifications</span>
                    <span className="font-label text-label-md text-success">
                      {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-2.5">
                    {notifications.map((n) => (
                      <li key={n.id} className="flex items-start gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            n.tone === 'warning' ? 'bg-warning' : 'bg-emerald'
                          }`}
                        />
                        <div>
                          <p className="font-body text-body-sm text-light-on-surface">{n.message}</p>
                          <p className="font-label text-label-md text-light-on-surface-variant">{n.time_label}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Profile Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="User profile menu"
                className="flex items-center gap-2 p-1 pr-2 rounded-full border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container transition-colors duration-state-change"
              >
                <img
                  src={user?.avatarUrl}
                  alt={user?.name || 'User'}
                  className="w-7 h-7 rounded-full object-cover bg-light-surface-container"
                />
                <span className="hidden md:inline font-label text-label-md text-light-on-surface">{firstName}</span>
                <span className="material-symbols-outlined text-base text-light-on-surface-variant" aria-hidden="true">
                  expand_more
                </span>
              </button>
              {profileOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 mt-2 w-48 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-lg py-1.5 z-30"
                >
                  <Link
                    to="/profile"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-body-sm text-light-on-surface hover:bg-light-surface-container"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">person</span>
                    <span>Profile &amp; Settings</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                    className="flex items-center gap-2 px-3.5 py-2 text-body-sm text-light-error hover:bg-light-error-container w-full text-left"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">logout</span>
                    <span>Log out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-gutter-md lg:p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg">
          <Outlet />
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      <dialog
        ref={drawerRef}
        aria-labelledby="mobile-drawer-title"
        className="m-0 h-full max-h-full w-72 bg-sidebar border-r border-light-outline-variant shadow-xl p-0"
      >
        <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-light-outline-variant">
          <h2 id="mobile-drawer-title" className="font-title text-title-lg text-light-on-surface">
            Pennywise
          </h2>
          <button
            type="button"
            onClick={() => drawerRef.current?.close()}
            aria-label="Close navigation"
            className="p-1.5 rounded-DEFAULT text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container"
          >
            <span className="material-symbols-outlined text-xl" aria-hidden="true">close</span>
          </button>
        </header>
        <nav className="p-gutter-md flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end
                aria-current={active ? 'page' : undefined}
                onClick={() => drawerRef.current?.close()}
                className={`flex items-center gap-gutter-sm px-3 py-2.5 rounded-md font-label text-label-lg ${
                  active
                    ? 'bg-emerald-tint text-light-primary'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container'
                }`}
              >
                {item.label}
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => {
              drawerRef.current?.close();
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-gutter-sm px-3 py-2.5 rounded-md text-light-error hover:bg-light-error-container font-label text-label-lg mt-4 text-left"
          >
            Log out
          </button>
        </nav>
      </dialog>
    </div>
  );
}
