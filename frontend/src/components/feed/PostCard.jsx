import { useState, useEffect } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import { likePost, getComments, addComment, tipPost, purchasePost, checkPurchase } from '../../services/postService';
import { getCreatorKey, holdsKey as holdsKeyApi } from '../../services/api';
import VerifiedBadge from '../common/VerifiedBadge';
import BuyKeyButton from '../common/BuyKeyButton';

const PostCard = ({ post, currentUser }) => {
  const [liked, setLiked] = useState(!!post.likedByMe);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState('');
  const [tipMessage, setTipMessage] = useState('');
  const [tipping, setTipping] = useState(false);
  const [holdsCreatorKey, setHoldsCreatorKey] = useState(false); // access pass
  const [hasPurchasedPost, setHasPurchasedPost] = useState(false); // bought THIS post
  const [purchasing, setPurchasing] = useState(false);
  const [creatorInfo, setCreatorInfo] = useState(null);
  const [creatorKey, setCreatorKey] = useState(null); // { keyPrice, creatorId, walletAddress }
  const [showShareModal, setShowShareModal] = useState(false);

  const isAuthor =
    creatorInfo && currentUser &&
    (creatorInfo.id || creatorInfo._id) === (currentUser.id || currentUser._id);

  useEffect(() => {
    setLiked(!!post.likedByMe);
    setLikesCount(post.likesCount || 0);
    fetchCreatorInfo();
    if (post.isPremium) {
      checkKeyAccess();
    }
  }, [post, currentUser]);

   useEffect(() => {
    const trackImpression = async () => {
      const token = localStorage.getItem('authToken');
      if (!token) return;
      
      try {
        await fetch(`${import.meta.env.VITE_API_URL}/posts/${post.postId}/impression`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
      } catch (error) {
        console.log('Impression tracking failed');
      }
    };

    trackImpression();
  }, [post.postId]);

  const fetchCreatorInfo = async () => {
    try {

      const response = await fetch(`${import.meta.env.VITE_API_URL}/users/profile/${post.author}`);
      if (response.ok) {
        const data = await response.json();
        setCreatorInfo(data);
      }
    } catch (error) {
      console.error('Error fetching creator info:', error);
    }
  };

  const checkKeyAccess = async () => {
    try {
      // Creator's key info (access pass price + id)
      const { data: key } = await getCreatorKey(post.author);
      setCreatorKey(key);

      if (currentUser && key?.creatorId) {
        // Gate 1: do I hold the creator's key (access pass)?
        const { data: k } = await holdsKeyApi(key.creatorId);
        setHoldsCreatorKey(!!k.holds);

        // Gate 2: have I bought THIS specific post?
        try {
          const { hasPurchased } = await checkPurchase(post.postId);
          setHasPurchasedPost(!!hasPurchased);
        } catch { /* ignore */ }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    }
  };

  // Buy this individual post (requires holding the creator's key first)
  const handleBuyPost = async () => {
    if (!currentUser || !(currentUser.walletAddress || currentUser.wallet_address)) {
      toast.error('Please connect your wallet first');
      return;
    }
    if (!holdsCreatorKey) {
      toast.error(`You need @${creatorInfo?.username || 'the creator'}'s key to buy their premium posts`);
      return;
    }
    const creatorWallet = creatorKey?.walletAddress || creatorInfo?.wallet_address;
    const price = post.price || '0';
    if (!creatorWallet) {
      toast.error("This creator hasn't linked a wallet yet");
      return;
    }
    if (!price || parseFloat(price) <= 0) {
      toast.error('This post has no price set');
      return;
    }

    setPurchasing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const tx = await signer.sendTransaction({
        to: creatorWallet,
        value: ethers.parseEther(String(price)),
      });
      toast.loading('Unlocking post…', { id: 'buypost' });
      await tx.wait();
      await purchasePost(post.postId, tx.hash, price);

      toast.success('Post unlocked!', { id: 'buypost' });
      setHasPurchasedPost(true);
    } catch (error) {
      console.error('Buy post error:', error);
      toast.error(error.shortMessage || error.response?.data?.error || error.message || 'Failed to unlock post', { id: 'buypost' });
    } finally {
      setPurchasing(false);
    }
  };

  const handleLike = async () => {
  if (!currentUser) {
    toast.error('Please login to like posts');
    return;
  }
  
  // Optimistic update
  const newLiked = !liked;
  const newCount = newLiked ? likesCount + 1 : likesCount - 1;
  
  setLiked(newLiked);
  setLikesCount(newCount);
  
  try {
    const data = await likePost(post.postId);
    // Sync with server
    setLiked(data.liked);
    setLikesCount(data.likesCount);
  } catch (error) {
    console.error('Like error:', error);
    // Revert on error
    setLiked(!newLiked);
    setLikesCount(likesCount);
    toast.error('Failed to like post');
  }
};

  const handleShowComments = async () => {
    if (!showComments) {
      setLoadingComments(true);
      try {
        const data = await getComments(post.postId);
        setComments(data);
      } catch (error) {
        console.error('Error loading comments:', error);
        toast.error('Failed to load comments');
      } finally {
        setLoadingComments(false);
      }
    }
    setShowComments(!showComments);
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      toast.error('Please login to comment');
      return;
    }
    if (!commentText.trim()) return;

    setSubmittingComment(true);
    try {
      const newComment = await addComment(post.postId, commentText);
      setComments([newComment, ...comments]);
      setCommentsCount(commentsCount + 1);
      setCommentText('');
      toast.success('Comment added!');
    } catch (error) {
      console.error('Comment error:', error);
      toast.error('Failed to add comment');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleTip = async () => {
    if (!currentUser || !currentUser.walletAddress) {
      toast.error('Please connect your wallet first');
      return;
    }
    if (!tipAmount || parseFloat(tipAmount) <= 0) {
      toast.error('Please enter a valid tip amount');
      return;
    }
    if (!creatorInfo || !(creatorInfo.wallet_address || creatorInfo.walletAddress)) {
      toast.error('Creator wallet not found');
      return;
    }

    setTipping(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const tx = await signer.sendTransaction({
        to: (creatorInfo.wallet_address || creatorInfo.walletAddress),
        value: ethers.parseEther(tipAmount),
      });

      toast.loading('Processing tip...');
      const receipt = await tx.wait();
      await tipPost(post.postId, tipAmount, receipt.hash, tipMessage);

      toast.success(`Tipped ${tipAmount} ETH!`);
      setShowTipModal(false);
      setTipAmount('');
      setTipMessage('');
    } catch (error) {
      console.error('Tip error:', error);
      toast.error(error.message || 'Failed to send tip');
    } finally {
      setTipping(false);
    }
  };

  // Premium access = own the creator's key (pass) AND buy this specific post.
  const canViewContent = !post.isPremium || isAuthor || (holdsCreatorKey && hasPurchasedPost);
  const postPriceLabel = post.price && parseFloat(post.price) > 0 ? post.price : '—';

  return (
    <div className="bg-white dark:bg-black border-b border-gray-200 dark:border-dark-700 hover:bg-gray-50/60 dark:hover:bg-dark-900/40 transition-colors">
            {/* Header */}
      <div className="p-4 flex items-center gap-3">
        <img
          src={creatorInfo?.profile_image_url || creatorInfo?.profileImageUrl || 'https://ui-avatars.com/api/?name=' + (creatorInfo?.username || 'User') + '&background=random'}
          alt={creatorInfo?.username}
          onClick={() => {
            const addr = creatorInfo?.wallet_address || creatorInfo?.walletAddress || creatorInfo?.id;
            if (addr) window.location.href = `/profile/${addr}`;
          }}
          className="w-10 h-10 rounded-full object-cover cursor-pointer hover:opacity-80 transition"
        />
        <div className="flex-1 min-w-0">
          <p
            onClick={() => {
              const addr = creatorInfo?.wallet_address || creatorInfo?.walletAddress || creatorInfo?.id;
              if (addr) window.location.href = `/profile/${addr}`;
            }}
            className="font-bold text-gray-900 dark:text-white cursor-pointer hover:underline flex items-center gap-1 truncate"
          >
            {creatorInfo?.display_name || creatorInfo?.displayName || creatorInfo?.username || 'Unknown'}
            {creatorInfo?.verified && <VerifiedBadge size="sm" />}
          </p>
          <p className="text-sm text-gray-500 truncate">
            @{creatorInfo?.username || 'unknown'} · {formatDistanceToNow(new Date(post.createdAt || post.created_at || Date.now()))} ago
          </p>
        </div>
        {post.isPremium && (
          <span className="flex-shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
            Premium
          </span>
        )}
      </div>

      {/* Content */}
      <div className="px-4 pb-3">
        {canViewContent ? (
          <>
            <p className="text-gray-800 dark:text-gray-200 mb-3">{post.content}</p>
            {post.mediaUrls && post.mediaUrls.length > 0 && (
              <div className={`grid ${post.mediaUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
                {post.mediaUrls.map((url, index) => (
                  /\.(mp4|webm|mov|ogg)(\?|$)/i.test(url) ? (
                    <video
                      key={index}
                      src={url}
                      controls
                      className="rounded-lg w-full object-cover bg-black"
                      style={{ maxHeight: '400px' }}
                    />
                  ) : (
                    <img
                      key={index}
                      src={url}
                      alt={`Media ${index + 1}`}
                      className="rounded-lg w-full object-cover"
                      style={{ maxHeight: '400px' }}
                    />
                  )
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="bg-primary-50 dark:bg-primary-900/10 rounded-lg p-6 text-center border-2 border-dashed border-primary-300 dark:border-primary-800">
            <svg className="w-16 h-16 mx-auto mb-3 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <h4 className="font-bold text-gray-900 dark:text-white mb-2">Premium Content</h4>

            {!holdsCreatorKey ? (
              // Stage 1: needs the creator's key (access pass)
              <>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  Get @{creatorInfo?.username || 'this creator'}'s key to access their premium posts, then unlock this post.
                </p>
                <div className="flex justify-center">
                  <BuyKeyButton
                    creatorId={creatorKey?.creatorId || creatorInfo?.id}
                    wallet={creatorKey?.walletAddress || creatorInfo?.wallet_address}
                    keyPrice={creatorKey?.keyPrice}
                    onBought={() => setHoldsCreatorKey(true)}
                  />
                </div>
              </>
            ) : (
              // Stage 2: has the key, must buy this specific post
              <>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                  You have @{creatorInfo?.username || 'the creator'}'s key. Unlock this post to view it.
                </p>
                <button
                  onClick={handleBuyPost}
                  disabled={purchasing}
                  className="px-6 py-2 bg-primary-600 text-white rounded-full font-semibold hover:bg-primary-700 disabled:opacity-50"
                >
                  {purchasing ? 'Unlocking…' : `Unlock post for ${postPriceLabel} ETH`}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Stats + actions are only available once the post is unlocked */}
      {canViewContent && (
      <>
      {/* Stats with impression icon */}
      <div className="px-4 py-2 flex items-center gap-4 text-sm text-gray-500 border-t border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span>{post.impressionCount || 0}</span>
        </div>
        <span>{likesCount} likes</span>
        <span>{commentsCount} comments</span>
      </div>

            {/* Actions Row - Icons Only */}
      <div className="flex items-center border-t border-gray-200 dark:border-gray-700">
        <button
          onClick={handleLike}
          className={`flex-1 flex items-center justify-center gap-1 py-3 hover:bg-gray-50 dark:hover:bg-gray-800 transition ${
            liked ? 'text-red-500' : 'text-gray-600 dark:text-gray-400'
          }`}
        >
          <svg className="w-5 h-5" fill={liked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
          <span className="text-sm">{likesCount}</span>
        </button>

        <button
          onClick={handleShowComments}
          className="flex-1 flex items-center justify-center gap-1 py-3 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="text-sm">{commentsCount}</span>
        </button>

                <button 
          onClick={() => setShowShareModal(true)}
          className="flex-1 flex items-center justify-center py-3 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
        </button>


        <button
          onClick={() => setShowTipModal(true)}
          className="flex-1 flex items-center justify-center py-3 text-yellow-600 dark:text-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-900/20 transition"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
      </div>
      </>
      )}

      {/* Comments Section */}
      {showComments && (
        <div className="px-4 pb-4 border-t border-gray-200 dark:border-gray-700 pt-4">
          {currentUser && (
            <form onSubmit={handleAddComment} className="mb-4 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-full bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="px-6 py-2 bg-primary-600 text-white rounded-full font-semibold hover:bg-primary-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {submittingComment ? '...' : 'Post'}
              </button>
            </form>
          )}

          {loadingComments ? (
            <p className="text-center text-gray-500 py-4">Loading...</p>
          ) : comments.length === 0 ? (
            <p className="text-center text-gray-500 py-4">No comments yet</p>
          ) : (
            <div className="space-y-3">
              {comments.map((comment) => {
                const goToAuthor = () => {
                  const target = comment.author?.walletAddress || comment.author?.wallet_address || comment.author?.id;
                  if (target) window.location.href = `/profile/${target}`;
                };
                return (
                <div key={comment.id || comment._id} className="flex gap-3">
                  <img
                    src={comment.author?.profileImageUrl || 'https://ui-avatars.com/api/?name=' + (comment.author?.username || 'User') + '&background=random'}
                    alt={comment.author?.username || 'User'}
                    onClick={goToAuthor}
                    className="w-10 h-10 rounded-full object-cover flex-shrink-0 cursor-pointer hover:opacity-80 transition"
                  />
                  <div className="flex-1">
                    <div className="bg-gray-100 dark:bg-gray-800 rounded-lg px-4 py-2">
                      <p
                        onClick={goToAuthor}
                        className="font-semibold text-sm text-gray-900 dark:text-white mb-1 cursor-pointer hover:underline inline-block"
                      >
                        {comment.author?.displayName || comment.author?.username || 'Unknown'}
                      </p>
                      <p className="text-gray-800 dark:text-gray-200">{comment.content}</p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 ml-2">
                      {formatDistanceToNow(new Date(comment.createdAt || comment.created_at || Date.now()))} ago
                    </p>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tip Modal */}
      {showTipModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white dark:bg-dark-800 rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Tip Creator</h3>
            <input
              type="number"
              step="0.001"
              value={tipAmount}
              onChange={(e) => setTipAmount(e.target.value)}
              placeholder="Amount (ETH)"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg mb-3 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            <textarea
              value={tipMessage}
              onChange={(e) => setTipMessage(e.target.value)}
              placeholder="Message (optional)"
              rows="3"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg mb-4 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowTipModal(false)}
                className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleTip}
                disabled={tipping || !tipAmount}
                className="flex-1 px-4 py-2 bg-amber-500 text-white rounded-lg font-semibold disabled:opacity-50"
              >
                {tipping ? 'Sending...' : 'Send Tip'}
              </button>
            </div>
          </div>
        </div>
      )}


            {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white dark:bg-dark-800 rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold mb-4 text-gray-900 dark:text-white">Share Post</h3>
            
            <div className="space-y-3 mb-4">
              {/* Twitter/X */}
              <button
                onClick={() => {
                  const url = `${window.location.origin}/post/${post.postId}`;
                  const text = `Check out this post on TribeChat!`;
                  window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank');
                }}
                className="w-full flex items-center gap-3 px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
                <span>Share on X</span>
              </button>

              {/* Instagram (copy link) */}
              <button
                onClick={() => {
                  const url = `${window.location.origin}/post/${post.postId}`;
                  navigator.clipboard.writeText(url);
                  toast.success('Link copied! You can share it on Instagram');
                }}
                className="w-full flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 text-white rounded-lg hover:opacity-90 transition"
              >
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
                <span>Copy link for Instagram</span>
              </button>

              {/* Copy Link */}
              <button
                onClick={() => {
                  const url = `${window.location.origin}/post/${post.postId}`;
                  navigator.clipboard.writeText(url);
                  toast.success('Link copied to clipboard!');
                  setShowShareModal(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>Copy Link</span>
              </button>
            </div>

            <button
              onClick={() => setShowShareModal(false)}
              className="w-full px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg font-semibold"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default PostCard;
