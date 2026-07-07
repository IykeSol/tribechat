import { useMemo } from 'react';
import InfiniteScroll from 'react-infinite-scroll-component';
import PostCard from './PostCard';

const FeedContainer = ({ posts, hasMore, loadMore, loading, currentUser }) => {
  // Deduplicate posts by whichever id field the backend provides
  const uniquePosts = useMemo(() => {
    const seen = new Set();
    return posts.filter(post => {
      const id = post._id || post.postId || post.post_id || post.id;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [posts]);

  if (loading && uniquePosts.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  if (uniquePosts.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400 dark:text-gray-500">No posts to display</p>
      </div>
    );
  }

  return (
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
          You've reached the end!
        </p>
      }
    >
      <div>
        {uniquePosts.map((post) => (
          <PostCard key={post._id || post.postId || post.post_id || post.id} post={post} currentUser={currentUser} />
        ))}
      </div>
    </InfiniteScroll>
  );
};

export default FeedContainer;
