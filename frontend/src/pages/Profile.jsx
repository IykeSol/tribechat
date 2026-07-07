import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getProfile, getUserPosts, getUserHoldings } from '../services/api';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import ProfileHeader from '../components/profile/ProfileHeader';
import FeedContainer from '../components/feed/FeedContainer';
import WalletSettings from '../components/profile/WalletSettings';
import VerifiedBadge from '../components/common/VerifiedBadge';
import { shortenAddress } from '../utils/formatters';
import toast from 'react-hot-toast';

const Profile = () => {
  const { address } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts'); // 'posts' | 'holdings'
  const [holdings, setHoldings] = useState(null);
  const [holdingsLoading, setHoldingsLoading] = useState(false);

  const myAddress = user?.wallet_address || user?.walletAddress;
  const isOwnProfile =
    !address ||
    myAddress?.toLowerCase() === address?.toLowerCase() ||
    user?.id === address;

  const profileKey = address || myAddress || user?.id;
  const { items: posts, hasMore, loadMore, refresh } = useInfiniteScroll(
    (page) => getUserPosts(profileKey, page),
    profileKey
  );

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await getProfile(address || myAddress || user?.id);
      setProfile(data);
    } catch (error) {
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [address, myAddress, user?.id]);

  useEffect(() => {
    if (address || user) {
      fetchProfile();
      // Posts reload automatically via the hook's resetKey (profileKey)
      setHoldings(null);
      setActiveTab('posts');
    }
  }, [address, user]);

  // Lazy-load holdings when the tab opens
  useEffect(() => {
    const fetchHoldings = async () => {
      if (activeTab !== 'holdings' || holdings || !profile) return;
      setHoldingsLoading(true);
      try {
        const { data } = await getUserHoldings(profile.id || profile.wallet_address);
        setHoldings(data);
      } catch {
        setHoldings({ keys: [], posts: [] });
      } finally {
        setHoldingsLoading(false);
      }
    };
    fetchHoldings();
  }, [activeTab, profile]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-400 dark:text-gray-500">Profile not found</p>
      </div>
    );
  }

  const tabs = [
    { key: 'posts', label: 'Posts' },
    { key: 'holdings', label: 'Holdings' },
  ];

  return (
    <div>
      {/* Sticky X-style page header */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-2 py-1.5 border-b border-gray-200 dark:border-dark-700 z-10 flex items-center gap-4">
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-800 transition-colors"
          aria-label="Back"
        >
          <svg className="w-5 h-5 text-gray-900 dark:text-white" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold text-gray-900 dark:text-white truncate flex items-center gap-1">
            {profile.display_name || profile.username}
            {profile.verified && <VerifiedBadge size="sm" />}
          </h1>
          <p className="text-xs text-gray-500">{posts.length} posts</p>
        </div>
      </div>

      <ProfileHeader
        profile={profile}
        isOwnProfile={isOwnProfile}
        onProfileUpdated={fetchProfile}
      />

      {/* Wallet Settings - Only on own profile */}
      {isOwnProfile && (
        <div className="px-4 mt-2">
          <WalletSettings />
        </div>
      )}

      {/* Tabs */}
      <div className="mt-4 border-b border-gray-200 dark:border-dark-700">
        <div className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-4 font-medium text-sm transition-colors relative hover:bg-gray-50 dark:hover:bg-dark-900 ${
                activeTab === tab.key
                  ? 'text-gray-900 dark:text-white font-bold'
                  : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {tab.label}
              {activeTab === tab.key && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 bg-primary-600 rounded-t-full" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab content */}
      <div>
        {activeTab === 'posts' ? (
          <div className="px-4 py-4">
            <FeedContainer
              posts={posts}
              hasMore={hasMore}
              loadMore={loadMore}
              loading={loading}
              currentUser={user}
            />
          </div>
        ) : holdingsLoading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
          </div>
        ) : (
          <div className="px-4 py-4 space-y-6">
            {/* Key holdings */}
            <div>
              <h3 className="font-extrabold text-gray-900 dark:text-white mb-3">Creator Keys</h3>
              {!holdings?.keys?.length ? (
                <p className="text-gray-500 text-sm py-4 text-center">No keys held yet</p>
              ) : (
                <div className="space-y-2">
                  {holdings.keys.map((k) => (
                    <div
                      key={k.id}
                      onClick={() =>
                        k.creator &&
                        navigate(`/profile/${k.creator.wallet_address || k.creator.id}`)
                      }
                      className="flex items-center gap-3 p-3 rounded-2xl border border-gray-200 dark:border-dark-600 hover:bg-gray-50 dark:hover:bg-dark-800 cursor-pointer transition-colors"
                    >
                      <img
                        src={
                          k.creator?.profile_image_url ||
                          `https://ui-avatars.com/api/?name=${k.creator?.username || 'C'}&background=random`
                        }
                        alt=""
                        className="w-10 h-10 rounded-full object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                          {k.creator?.display_name || k.creator?.username || shortenAddress(k.creator_address || '')}
                          {k.creator?.verified && <VerifiedBadge size="sm" />}
                        </p>
                        <p className="text-sm text-gray-500">
                          {k.amount || k.balance || 0} keys
                        </p>
                      </div>
                      <svg className="w-5 h-5 text-yellow-500 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Premium posts unlocked via keys */}
            <div>
              <h3 className="font-extrabold text-gray-900 dark:text-white mb-3">Unlocked Posts</h3>
              {!holdings?.posts?.length ? (
                <p className="text-gray-500 text-sm py-4 text-center">
                  Buy a creator's key to unlock their premium posts
                </p>
              ) : (
                <div className="space-y-2">
                  {holdings.posts.map((p) => (
                    <div
                      key={p.post_id}
                      className="p-3 rounded-2xl border border-gray-200 dark:border-dark-600"
                    >
                      <p className="text-gray-900 dark:text-white text-sm line-clamp-2">
                        {p.content || 'Premium post'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-medium text-green-600 dark:text-green-500">Unlocked</span>
                        {p.media_urls?.length > 0 && (
                          <span className="text-xs text-gray-400">· {p.media_urls.length} media</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Profile;
