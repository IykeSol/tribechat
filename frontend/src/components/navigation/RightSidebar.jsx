import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSuggestions, search as searchApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import VerifiedBadge from '../common/VerifiedBadge';
import FollowButton from '../common/FollowButton';

// X-style right column: search, premium promo, who to follow
const RightSidebar = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [creators, setCreators] = useState([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        const { data } = await getSuggestions();
        setCreators((data || []).slice(0, 4));
      } catch {
        // Non-critical
      }
    };
    fetchSuggestions();
  }, [user]);

  useEffect(() => {
    if (!query.trim()) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await searchApi(query.trim());
        setResults(data.users || []);
      } catch {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const submitSearch = (e) => {
    e.preventDefault();
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
      setResults(null);
    }
  };

  const UserRow = ({ creator, onFollowChange }) => (
    <div
      onClick={() => {
        setQuery('');
        navigate(`/profile/${creator.wallet_address || creator.id}`);
      }}
      className="flex items-center gap-3 px-4 py-3 hover:bg-gray-100 dark:hover:bg-dark-700 cursor-pointer transition-colors"
    >
      <img
        src={creator.profile_image_url || `https://ui-avatars.com/api/?name=${creator.username || 'User'}&background=random`}
        alt=""
        className="w-10 h-10 rounded-full object-cover flex-shrink-0"
      />
      <div className="flex-1 min-w-0">
        <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
          {creator.display_name || creator.username}
          {creator.verified && <VerifiedBadge size="sm" />}
        </p>
        <p className="text-sm text-gray-500 truncate">@{creator.username}</p>
      </div>
      <FollowButton
        userId={creator.id}
        initialFollowing={creator.isFollowing}
        onChange={(f) => onFollowChange?.(creator.id, f)}
        size="sm"
      />
    </div>
  );

  return (
    <aside className="hidden lg:block w-80 xl:w-96 flex-shrink-0 px-6 py-4 space-y-4 sticky top-0 h-screen overflow-y-auto">
      {/* Search */}
      <form onSubmit={submitSearch} className="relative">
        <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
        </svg>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people and posts"
          className="w-full pl-12 pr-4 py-3 bg-gray-100 dark:bg-dark-800 border border-transparent focus:border-primary-500 focus:bg-white dark:focus:bg-dark-900 rounded-full text-gray-900 dark:text-white outline-none transition-colors"
        />
        {results !== null && (
          <div className="absolute top-full mt-2 left-0 right-0 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-2xl shadow-xl overflow-hidden z-40 max-h-96 overflow-y-auto">
            {results.length === 0 ? (
              <p className="px-4 py-6 text-center text-gray-500">No people found</p>
            ) : (
              results.slice(0, 6).map((c) => <UserRow key={c.id} creator={c} />)
            )}
            <button
              type="submit"
              className="w-full px-4 py-3 text-left text-primary-600 dark:text-primary-400 hover:bg-gray-100 dark:hover:bg-dark-700 font-medium border-t border-gray-100 dark:border-dark-700"
            >
              Search for "{query}" in posts →
            </button>
          </div>
        )}
      </form>

      {/* Premium promo */}
      {!user?.verified && (
        <div className="bg-gray-50 dark:bg-dark-800 rounded-2xl p-4 border border-gray-200 dark:border-dark-600">
          <h2 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            Go Premium <VerifiedBadge />
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1 mb-3">
            Get the blue tick, unlock 100x key supply, and post premium content.
          </p>
          <Link
            to="/premium"
            className="inline-block px-5 py-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold rounded-full hover:opacity-90 transition-opacity"
          >
            Subscribe
          </Link>
        </div>
      )}

      {/* Who to follow */}
      <div className="bg-gray-50 dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-600 overflow-hidden">
        <h2 className="text-xl font-extrabold text-gray-900 dark:text-white px-4 pt-3 pb-2">
          Who to follow
        </h2>
        {creators.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-gray-500">No suggestions yet</p>
        ) : (
          creators.map((c) => (
            <UserRow
              key={c.id}
              creator={c}
              onFollowChange={(id, following) => {
                // Drop from suggestions once followed
                if (following) setCreators((prev) => prev.filter((x) => x.id !== id));
              }}
            />
          ))
        )}
        <Link
          to="/marketplace"
          className="block px-4 py-3 text-primary-600 dark:text-primary-400 hover:bg-gray-100 dark:hover:bg-dark-700 transition-colors"
        >
          Show more
        </Link>
      </div>
    </aside>
  );
};

export default RightSidebar;
