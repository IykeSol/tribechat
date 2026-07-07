import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { followUser, unfollowUser } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

// X-style follow button: black/white "Follow", turns into outlined
// "Following" that shows "Unfollow" in red on hover
const FollowButton = ({ userId, initialFollowing = false, onChange, size = 'md' }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [following, setFollowing] = useState(initialFollowing);
  const [hovering, setHovering] = useState(false);
  const [loading, setLoading] = useState(false);

  // Reflect the server's truth when the parent provides/updates it
  // (prevents the button "bouncing back" to Follow after a refetch)
  useEffect(() => {
    setFollowing(initialFollowing);
  }, [initialFollowing]);

  const sizeClasses = size === 'sm' ? 'px-4 py-1.5 text-sm' : 'px-5 py-2';

  const handleClick = async (e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please login to follow users');
      navigate('/login');
      return;
    }

    setLoading(true);
    const next = !following;
    setFollowing(next);
    try {
      const { data } = next ? await followUser(userId) : await unfollowUser(userId);
      onChange?.(data.following, data.followersCount);
    } catch (error) {
      setFollowing(!next);
      toast.error(error.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (following) {
    return (
      <button
        onClick={handleClick}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        disabled={loading}
        className={`${sizeClasses} rounded-full font-bold border transition-colors disabled:opacity-60 ${
          hovering
            ? 'border-red-300 text-red-600 bg-red-50 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
            : 'border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white bg-transparent'
        }`}
      >
        {hovering ? 'Unfollow' : 'Following'}
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={loading}
      className={`${sizeClasses} rounded-full font-bold bg-gray-900 text-white dark:bg-white dark:text-gray-900 hover:opacity-90 transition-opacity disabled:opacity-60`}
    >
      Follow
    </button>
  );
};

export default FollowButton;
