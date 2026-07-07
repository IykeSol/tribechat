import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useWallet } from '../../hooks/useWallet';
import { useTheme } from '../../contexts/ThemeContext';
import { useUnreadMessages } from '../../hooks/useUnreadMessages';
import { useUnreadNotifications } from '../../hooks/useUnreadNotifications';
import { shortenAddress } from '../../utils/formatters';
import VerifiedBadge from '../common/VerifiedBadge';
import { LogoMark } from '../common/Logo';

// X-style desktop left sidebar
const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { account, isAuthenticated: walletConnected, disconnect } = useWallet();
  const { theme, toggleTheme } = useTheme();
  const unreadCount = useUnreadMessages();
  const unreadNotifs = useUnreadNotifications();
  const [showMenu, setShowMenu] = useState(false);

  const isAuthenticated = user || walletConnected;
  const displayName = user?.display_name || user?.username || (account ? shortenAddress(account) : 'Guest');

  const handleLogout = () => {
    setShowMenu(false);
    if (walletConnected) disconnect();
    if (user) logout();
  };

  const items = [
    {
      label: 'Home',
      path: '/',
      icon: (active) => (
        <svg className="w-7 h-7" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10" />
        </svg>
      ),
    },
    {
      label: 'Marketplace',
      path: '/marketplace',
      icon: () => (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      label: 'Notifications',
      path: '/notifications',
      badge: unreadNotifs,
      icon: () => (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
      ),
    },
    {
      label: 'Messages',
      path: '/messages',
      badge: unreadCount,
      icon: () => (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      label: 'Premium',
      path: '/premium',
      icon: () => <VerifiedBadge size="lg" className="!text-current" />,
    },
    {
      label: 'Dashboard',
      path: '/dashboard',
      icon: () => (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: () => (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="hidden md:flex flex-col justify-between sticky top-0 h-screen w-20 xl:w-64 px-2 xl:px-4 py-4 flex-shrink-0">
      <div>
        {/* Logo */}
        <Link to="/" className="flex items-center space-x-2 px-3 mb-4">
          <LogoMark size={36} className="rounded-xl flex-shrink-0" />
          <span className="text-xl font-extrabold tracking-tight text-gray-900 dark:text-white hidden xl:block">
            Tribe<span className="text-primary-600">Chat</span>
          </span>
        </Link>

        {/* Nav items */}
        <nav className="space-y-1">
          {items.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center xl:space-x-4 px-3 py-3 rounded-full transition-colors w-fit xl:w-auto ${
                  active
                    ? 'font-bold text-gray-900 dark:text-white'
                    : 'text-gray-700 dark:text-gray-300'
                } hover:bg-gray-100 dark:hover:bg-dark-800`}
              >
                <div className="relative">
                  {item.icon(active)}
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-primary-600 text-white text-[11px] font-bold rounded-full flex items-center justify-center">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className="hidden xl:block text-xl">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Post button */}
        <Link
          to="/create"
          className="mt-4 flex items-center justify-center bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-full transition-colors w-12 h-12 xl:w-full xl:h-auto xl:py-3"
        >
          <svg className="w-6 h-6 xl:hidden" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden xl:block text-lg">Post</span>
        </Link>
      </div>

      {/* Bottom: theme toggle + account chip */}
      <div className="space-y-2">
        <button
          onClick={toggleTheme}
          className="flex items-center xl:space-x-4 px-3 py-2 rounded-full text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-800 transition-colors"
        >
          {theme === 'dark' ? (
            <svg className="w-6 h-6 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
            </svg>
          ) : (
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
              <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
            </svg>
          )}
          <span className="hidden xl:block">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>

        {isAuthenticated ? (
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="flex items-center xl:space-x-3 w-full px-2 py-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-800 transition-colors"
            >
              {user?.profile_image_url || user?.profileImageUrl ? (
                <img
                  src={user.profile_image_url || user.profileImageUrl}
                  alt=""
                  className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                />
              ) : (
                <div className="w-10 h-10 bg-primary-600 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
                  {(user?.username?.[0] || 'U').toUpperCase()}
                </div>
              )}
              <div className="hidden xl:block flex-1 text-left min-w-0">
                <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                  {displayName}
                  {user?.verified && <VerifiedBadge size="sm" />}
                </p>
                <p className="text-sm text-gray-500 truncate">@{user?.username || 'wallet'}</p>
              </div>
            </button>

            {showMenu && (
              <div className="absolute bottom-full left-0 mb-2 w-56 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-2xl shadow-lg py-2 z-50">
                <button
                  onClick={() => { setShowMenu(false); navigate('/profile'); }}
                  className="block w-full text-left px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-700"
                >
                  My Profile
                </button>
                <button
                  onClick={handleLogout}
                  className="block w-full text-left px-4 py-2 text-red-600 dark:text-red-400 hover:bg-gray-100 dark:hover:bg-dark-700"
                >
                  Log out
                </button>
              </div>
            )}
          </div>
        ) : (
          <Link
            to="/login"
            className="flex items-center justify-center bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-full py-3 px-4 transition-colors"
          >
            <span className="hidden xl:block">Get Started</span>
            <svg className="w-6 h-6 xl:hidden" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
            </svg>
          </Link>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
