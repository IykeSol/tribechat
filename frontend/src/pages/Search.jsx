import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { search as searchApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import PostCard from '../components/feed/PostCard';
import VerifiedBadge from '../components/common/VerifiedBadge';

const Search = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const q = params.get('q') || '';
  const [input, setInput] = useState(q);
  const [data, setData] = useState({ users: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState('all'); // 'all' | 'people' | 'posts'

  useEffect(() => {
    setInput(q);
    if (!q.trim()) {
      setData({ users: [], posts: [] });
      return;
    }
    setLoading(true);
    searchApi(q)
      .then(({ data }) => setData({ users: data.users || [], posts: data.posts || [] }))
      .catch(() => setData({ users: [], posts: [] }))
      .finally(() => setLoading(false));
  }, [q]);

  const submit = (e) => {
    e.preventDefault();
    if (input.trim()) setParams({ q: input.trim() });
  };

  const showPeople = tab === 'all' || tab === 'people';
  const showPosts = tab === 'all' || tab === 'posts';

  return (
    <div>
      {/* Header + search box */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <form onSubmit={submit} className="relative">
          <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
          </svg>
          <input
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search people and posts"
            className="w-full pl-12 pr-4 py-2.5 bg-gray-100 dark:bg-dark-800 rounded-full text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary-500"
          />
        </form>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-dark-700">
        {['all', 'people', 'posts'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-3 text-sm font-medium capitalize relative ${
              tab === t ? 'text-gray-900 dark:text-white font-bold' : 'text-gray-500'
            }`}
          >
            {t}
            {tab === t && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-primary-600 rounded-t-full" />}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
        </div>
      ) : !q.trim() ? (
        <p className="text-center text-gray-500 py-12">Search for people or posts.</p>
      ) : (
        <div>
          {/* People */}
          {showPeople && data.users.length > 0 && (
            <div className="border-b border-gray-200 dark:border-dark-700">
              {tab === 'all' && <h2 className="px-4 pt-3 font-extrabold text-gray-900 dark:text-white">People</h2>}
              {data.users.map((u) => (
                <button
                  key={u.id}
                  onClick={() => navigate(`/profile/${u.wallet_address || u.id}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-dark-800 text-left transition-colors"
                >
                  <img
                    src={u.profile_image_url || `https://ui-avatars.com/api/?name=${u.username || 'User'}&background=random`}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                      {u.display_name || u.username}
                      {u.verified && <VerifiedBadge size="sm" />}
                    </p>
                    <p className="text-sm text-gray-500 truncate">@{u.username}</p>
                    {u.bio && <p className="text-sm text-gray-600 dark:text-gray-400 truncate">{u.bio}</p>}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Posts */}
          {showPosts && data.posts.length > 0 && (
            <div>
              {tab === 'all' && <h2 className="px-4 pt-3 pb-1 font-extrabold text-gray-900 dark:text-white">Posts</h2>}
              {data.posts.map((p) => (
                <PostCard key={p._id || p.postId} post={p} currentUser={user} />
              ))}
            </div>
          )}

          {(showPeople || showPosts) &&
            (tab === 'people' ? data.users.length === 0 : tab === 'posts' ? data.posts.length === 0 : data.users.length === 0 && data.posts.length === 0) && (
              <p className="text-center text-gray-500 py-12">No results for "{q}"</p>
            )}
        </div>
      )}
    </div>
  );
};

export default Search;
