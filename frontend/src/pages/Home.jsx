import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll';
import { getFeed } from '../services/api';
import InfiniteScroll from 'react-infinite-scroll-component';
import PostCard from '../components/feed/PostCard';
import { useAuth } from '../contexts/AuthContext';

const Home = () => {
  const { user } = useAuth();
  const { items: posts, loading, hasMore, loadMore, refresh } = useInfiniteScroll(getFeed);
  const [uniquePosts, setUniquePosts] = useState([]);

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    const seen = new Set();
    const deduped = posts.filter(post => {
      const id = post._id || post.postId;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    setUniquePosts(deduped);
  }, [posts]);

  return (
    <div>
      {/* Sticky X-style header */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Home</h1>
      </div>

      {/* Composer strip → full create page */}
      {user && (
        <Link
          to="/create"
          className="flex items-center gap-3 px-4 py-4 border-b border-gray-200 dark:border-dark-700 hover:bg-gray-50 dark:hover:bg-dark-900 transition-colors"
        >
          {user.profile_image_url || user.profileImageUrl ? (
            <img
              src={user.profile_image_url || user.profileImageUrl}
              alt=""
              className="w-11 h-11 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-11 h-11 bg-primary-600 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0">
              {(user.username?.[0] || 'U').toUpperCase()}
            </div>
          )}
          <span className="flex-1 text-gray-500 text-lg">What's happening?</span>
          <span className="px-4 py-1.5 bg-primary-600 text-white font-bold rounded-full text-sm">
            Post
          </span>
        </Link>
      )}

      {loading && uniquePosts.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
        </div>
      ) : (
        <InfiniteScroll
          dataLength={uniquePosts.length}
          next={loadMore}
          hasMore={hasMore}
          loader={
            <div className="flex justify-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
            </div>
          }
          endMessage={
            <p className="text-center text-gray-400 dark:text-gray-500 py-4">
              No more posts to show
            </p>
          }
        >
          <div>
            {uniquePosts.map((post) => (
              <PostCard key={post._id} post={post} currentUser={user} />
            ))}
          </div>
        </InfiniteScroll>
      )}

      {uniquePosts.length === 0 && !loading && (
        <div className="text-center py-12">
          <p className="text-gray-400 dark:text-gray-500">No posts yet. Be the first to create one!</p>
        </div>
      )}
    </div>
  );
};

export default Home;
