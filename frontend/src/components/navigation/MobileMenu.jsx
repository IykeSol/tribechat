import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useWallet } from '../../hooks/useWallet';
import { shortenAddress } from '../../utils/formatters';
import VerifiedBadge from '../common/VerifiedBadge';

// Slide-out drawer for mobile (opened by tapping the avatar in the top bar).
// Quick links only — search + Who to follow live on the Explore page.
const MobileMenu = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { account, isAuthenticated: walletConnected, disconnect } = useWallet();

  const go = (path) => { onClose(); navigate(path); };

  const handleLogout = () => {
    onClose();
    if (walletConnected) disconnect();
    if (user) logout();
  };

  const displayName = user?.display_name || user?.username || (account ? shortenAddress(account) : 'Guest');

  const links = [
    { label: 'Home', path: '/', icon: 'M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10' },
    { label: 'Profile', path: '/profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    { label: 'Marketplace', path: '/marketplace', icon: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z' },
    { label: 'Explore', path: '/explore', icon: 'M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z' },
    { label: 'Dashboard', path: '/dashboard', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
    { label: 'Premium', path: '/premium', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 md:hidden transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      onClick={onClose}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Panel */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className={`absolute left-0 top-0 h-full w-80 max-w-[85%] bg-white dark:bg-dark-900 shadow-xl overflow-y-auto transition-transform ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* User header */}
        <div className="p-4 border-b border-gray-200 dark:border-dark-700">
          <button onClick={() => go('/profile')} className="flex items-center gap-3 w-full text-left">
            {user?.profile_image_url || user?.profileImageUrl ? (
              <img src={user.profile_image_url || user.profileImageUrl} alt="" className="w-12 h-12 rounded-full object-cover" />
            ) : (
              <div className="w-12 h-12 bg-primary-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                {(user?.username?.[0] || 'U').toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                {displayName}
                {user?.verified && <VerifiedBadge size="sm" />}
              </p>
              <p className="text-sm text-gray-500 truncate">@{user?.username || 'wallet'}</p>
            </div>
          </button>
        </div>

        {/* Quick links */}
        <nav className="py-2">
          {links.map((l) => (
            <button
              key={l.path}
              onClick={() => go(l.path)}
              className="flex items-center gap-4 w-full text-left px-4 py-3 text-gray-900 dark:text-white font-medium hover:bg-gray-100 dark:hover:bg-dark-800"
            >
              <svg className="w-6 h-6 text-gray-700 dark:text-gray-300" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d={l.icon} />
              </svg>
              {l.label}
            </button>
          ))}
        </nav>

        {/* Logout */}
        {(user || walletConnected) && (
          <div className="p-4 border-t border-gray-200 dark:border-dark-700">
            <button onClick={handleLogout} className="text-red-600 dark:text-red-400 font-semibold">
              {user ? 'Log out' : 'Disconnect'}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

export default MobileMenu;
