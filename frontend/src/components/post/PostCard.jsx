import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

const PostCard = ({ post, onBuyKeys }) => {
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [likes, setLikes] = useState(post.likes || 0);
  const [showComments, setShowComments] = useState(false);

  const isLocked = post.isPremium && !post.hasAccess;
  const isOwner = user?.id === post.creator?.id;

  const handleLike = async () => {
    if (!user) {
      toast.error('Please login to like');
      return;
    }
    setLiked(!liked);
    setLikes(liked ? likes - 1 : likes + 1);
  };

  const handleComment = () => {
    if (!user) {
      toast.error('Please login to comment');
      return;
    }
    setShowComments(!showComments);
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.origin + '/post/' + post.id);
    toast.success('Link copied!');
  };

  const handleTip = () => {
    if (!user) {
      toast.error('Please login to tip');
      return;
    }
    toast('Tip feature coming soon!');
  };

  return (
    <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg mb-4">
      {/* Header */}
      <div className="flex items-center p-4 space-x-3">
        <Link to={`/profile/${post.creator?.walletAddress}`}>
          <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-bold">
            {post.creator?.profileImageUrl ? (
              <img src={post.creator.profileImageUrl} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              post.creator?.username?.[0]?.toUpperCase()
            )}
          </div>
        </Link>
        <div className="flex-1">
          <Link to={`/profile/${post.creator?.walletAddress}`}>
            <p className="font-semibold text-gray-900 dark:text-white hover:underline">
              {post.creator?.displayName || post.creator?.username}
            </p>
          </Link>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            @{post.creator?.username} · {post.timeAgo || '1h'}
          </p>
        </div>
        {isOwner && (
          <button className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200">
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
            </svg>
          </button>
        )}
      </div>

      {/* Content */}
      <div className="px-4 pb-3">
        <p className="text-gray-900 dark:text-white whitespace-pre-wrap">
          {isLocked ? post.content.substring(0, 100) + '...' : post.content}
        </p>
      </div>

      {/* Media */}
      {post.mediaUrl && (
        <div className="relative">
          {isLocked && (
            <div className="absolute inset-0 bg-black bg-opacity-70 flex items-center justify-center z-10 backdrop-blur-md">
              <div className="text-center">
                <svg className="w-16 h-16 mx-auto mb-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <button
                  onClick={() => onBuyKeys(post.creator)}
                  className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-semibold"
                >
                  Buy Keys to Unlock
                </button>
                <p className="text-white text-sm mt-2">
                  {post.creator?.keyPrice || '0.01'} ETH per key
                </p>
              </div>
            </div>
          )}
          <img
            src={post.mediaUrl}
            alt="Post media"
            className={`w-full max-h-96 object-cover ${isLocked ? 'filter blur-lg' : ''}`}
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-dark-600">
        <button
          onClick={handleLike}
          className={`flex items-center space-x-2 ${liked ? 'text-red-500' : 'text-gray-500 dark:text-gray-400'} hover:text-red-500 transition-colors`}
        >
          <svg className="w-5 h-5" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
          <span className="text-sm font-medium">{likes}</span>
        </button>

        <button
          onClick={handleComment}
          className="flex items-center space-x-2 text-gray-500 dark:text-gray-400 hover:text-primary-600 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="text-sm font-medium">{post.comments || 0}</span>
        </button>

        <button
          onClick={handleShare}
          className="flex items-center space-x-2 text-gray-500 dark:text-gray-400 hover:text-green-600 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <span className="text-sm font-medium">Share</span>
        </button>

        <button
          onClick={handleTip}
          className="flex items-center space-x-2 text-gray-500 dark:text-gray-400 hover:text-yellow-600 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm font-medium">Tip</span>
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="border-t border-gray-200 dark:border-dark-600 p-4">
          <div className="flex space-x-3">
            <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-white text-sm font-bold">
              {user?.username?.[0]?.toUpperCase()}
            </div>
            <input
              type="text"
              placeholder="Write a comment..."
              className="flex-1 bg-gray-100 dark:bg-dark-700 border-0 rounded-full px-4 py-2 focus:ring-2 focus:ring-primary-500"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default PostCard;
