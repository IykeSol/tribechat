import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '../../hooks/useWallet';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import Button from '../common/Button';
import { LogoMark } from '../common/Logo';
import MobileMenu from './MobileMenu';

// Mobile-only top bar (desktop uses the X-style left Sidebar)
const TopNav = () => {
  const { user } = useAuth();
  const { isAuthenticated: walletConnected } = useWallet();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isAuthenticated = walletConnected || user;

  return (
    <>
    {/* Drawer lives OUTSIDE the blurred bar so its fixed overlay covers the
        whole screen (backdrop-blur would otherwise trap it inside the bar). */}
    <MobileMenu isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

    <nav className="fixed top-0 left-0 right-0 bg-white/90 dark:bg-dark-900/90 backdrop-blur border-b border-gray-200 dark:border-dark-700 z-40 md:hidden">
      <div className="flex items-center justify-between h-14 px-4">
        {/* Avatar opens the drawer (search + who to follow + menu) */}
        {isAuthenticated ? (
          <button onClick={() => setDrawerOpen(true)} aria-label="Open menu">
            {user?.profile_image_url || user?.profileImageUrl ? (
              <img
                src={user.profile_image_url || user.profileImageUrl}
                alt=""
                className="w-8 h-8 rounded-full object-cover"
              />
            ) : (
              <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center text-white font-bold text-sm">
                {(user?.username?.[0] || 'U').toUpperCase()}
              </div>
            )}
          </button>
        ) : (
          <div className="w-8" />
        )}

        {/* Logo center */}
        <Link to="/" className="absolute left-1/2 -translate-x-1/2">
          <LogoMark size={32} className="rounded-lg" />
        </Link>

        {/* Right: theme toggle + login */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-800 transition-colors"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <svg className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-gray-700" fill="currentColor" viewBox="0 0 20 20">
                <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
              </svg>
            )}
          </button>

          {!isAuthenticated && (
            <Link to="/login">
              <Button>Login</Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
    </>
  );
};

export default TopNav;
