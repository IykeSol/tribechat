import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { getNotifications, markNotificationsRead } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import VerifiedBadge from '../components/common/VerifiedBadge';

const POLL_INTERVAL = 12000;

// Icon + phrasing per notification type
const META = {
  like: { verb: 'liked your post', color: 'text-red-500', icon: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z' },
  comment: { verb: 'commented on your post', color: 'text-blue-500', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
  tip: { verb: 'tipped you', color: 'text-amber-500', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  purchase: { verb: 'unlocked your premium post', color: 'text-primary-500', icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z' },
  key_sale: { verb: 'bought your key', color: 'text-yellow-500', icon: 'M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z' },
  share: { verb: 'shared your post', color: 'text-green-500', icon: 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z' },
  follow: { verb: 'followed you', color: 'text-primary-500', icon: 'M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z' },
};

const Notifications = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchItems = useCallback(async () => {
    try {
      const { data } = await getNotifications();
      setItems(data);
    } catch {
      // keep old list on transient error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    fetchItems();
    markNotificationsRead().catch(() => {}); // opening the page clears the badge
    const timer = setInterval(fetchItems, POLL_INTERVAL);
    return () => clearInterval(timer);
  }, [user, fetchItems]);

  return (
    <div>
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Notifications</h1>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
        </div>
      ) : !user ? (
        <p className="text-center text-gray-500 py-12">Log in to see your notifications.</p>
      ) : items.length === 0 ? (
        <div className="text-center py-16 px-6">
          <svg className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <p className="text-gray-500">No notifications yet. Activity on your posts and keys shows up here.</p>
        </div>
      ) : (
        <div>
          {items.map((n) => {
            const m = META[n.type] || { verb: n.type, color: 'text-gray-500', icon: 'M13 16h-1v-4h-1m1-4h.01' };
            const actor = n.actor;
            const name = actor?.display_name || actor?.username || 'Someone';
            return (
              <div
                key={n.id}
                onClick={() => actor && navigate(`/profile/${actor.wallet_address || actor.id}`)}
                className={`flex items-start gap-3 px-4 py-3 border-b border-gray-200 dark:border-dark-700 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-dark-900 ${
                  n.is_read ? '' : 'bg-primary-50/40 dark:bg-primary-900/10'
                }`}
              >
                {/* type icon */}
                <div className={`flex-shrink-0 mt-0.5 ${m.color}`}>
                  <svg className="w-6 h-6" fill={n.type === 'like' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d={m.icon} />
                  </svg>
                </div>

                {/* actor avatar */}
                <img
                  src={actor?.profile_image_url || `https://ui-avatars.com/api/?name=${actor?.username || 'User'}&background=random`}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                />

                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 dark:text-white">
                    <span className="font-bold inline-flex items-center gap-1">
                      {name}
                      {actor?.verified && <VerifiedBadge size="sm" />}
                    </span>{' '}
                    <span className="text-gray-600 dark:text-gray-300">
                      {m.verb}
                      {n.amount && (n.type === 'tip' || n.type === 'key_sale') ? ` ${n.amount} ETH` : ''}
                    </span>
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {formatDistanceToNow(new Date(n.created_at))} ago
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Notifications;
