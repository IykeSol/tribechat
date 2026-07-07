import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSuggestions } from '../services/api';
import VerifiedBadge from '../components/common/VerifiedBadge';
import FollowButton from '../components/common/FollowButton';

// Explore: search bar on top, Who to follow underneath.
const Explore = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSuggestions()
      .then(({ data }) => setSuggestions(data || []))
      .catch(() => setSuggestions([]))
      .finally(() => setLoading(false));
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div>
      {/* Sticky header + search */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white mb-3">Explore</h1>
        <form onSubmit={submit} className="relative">
          <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people and posts"
            className="w-full pl-12 pr-4 py-2.5 bg-gray-100 dark:bg-dark-800 rounded-full text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500"
          />
        </form>
      </div>

      {/* Who to follow */}
      <div className="px-4 py-4">
        <h2 className="text-lg font-extrabold text-gray-900 dark:text-white mb-2">Who to follow</h2>

        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
          </div>
        ) : suggestions.length === 0 ? (
          <p className="text-gray-500 text-sm py-4">No suggestions right now.</p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-dark-700">
            {suggestions.map((c) => (
              <div key={c.id} className="flex items-center gap-3 py-3">
                <button
                  onClick={() => navigate(`/profile/${c.wallet_address || c.id}`)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left"
                >
                  <img
                    src={c.profile_image_url || `https://ui-avatars.com/api/?name=${c.username || 'User'}&background=random`}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                      {c.display_name || c.username}
                      {c.verified && <VerifiedBadge size="sm" />}
                    </p>
                    <p className="text-sm text-gray-500 truncate">@{c.username}</p>
                    {c.bio && <p className="text-sm text-gray-600 dark:text-gray-400 truncate">{c.bio}</p>}
                  </div>
                </button>
                <FollowButton
                  userId={c.id}
                  initialFollowing={c.isFollowing}
                  onChange={(f) => { if (f) setSuggestions((prev) => prev.filter((x) => x.id !== c.id)); }}
                  size="sm"
                />
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => navigate('/marketplace')}
          className="mt-4 text-primary-600 dark:text-primary-400 font-medium"
        >
          Browse all creators
        </button>
      </div>
    </div>
  );
};

export default Explore;
