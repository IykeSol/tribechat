import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import Button from '../common/Button';
import VerifiedBadge from '../common/VerifiedBadge';
import FollowButton from '../common/FollowButton';
import BuyKeyButton from '../common/BuyKeyButton';
import { shortenAddress, formatNumber } from '../../utils/formatters';
import { startConversation, getFollowers, getFollowing } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import EditProfile from './EditProfile';

const ProfileHeader = ({ profile, isOwnProfile, onProfileUpdated }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showEditModal, setShowEditModal] = useState(false);
  const [followersCount, setFollowersCount] = useState(profile.followersCount || 0);
  const [listModal, setListModal] = useState(null); // 'followers' | 'following' | null
  const [listUsers, setListUsers] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [tipAmount, setTipAmount] = useState('0.001');
  const [tipping, setTipping] = useState(false);

  useEffect(() => {
    setFollowersCount(profile.followersCount || 0);
  }, [profile]);

  const username = profile.username;
  const displayName = profile.display_name || profile.displayName || username;
  const walletAddress = profile.wallet_address || profile.walletAddress;
  const profileImage = profile.profile_image_url || profile.profileImageUrl;
  const coverImage = profile.cover_image_url || profile.coverImageUrl;
  const joined = profile.created_at || profile.createdAt;

  const handleMessage = async () => {
    if (!user) {
      toast.error('Please login to send messages');
      navigate('/login');
      return;
    }
    setOpeningChat(true);
    try {
      const { data } = await startConversation(profile.id || walletAddress);
      navigate(`/messages/${data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not open chat');
    } finally {
      setOpeningChat(false);
    }
  };

  const handleTip = async () => {
    if (!user) {
      toast.error('Please login to tip');
      navigate('/login');
      return;
    }
    if (!window.ethereum) {
      toast.error('MetaMask is required to tip');
      return;
    }
    if (!walletAddress) {
      toast.error("This creator hasn't linked a wallet yet");
      return;
    }
    if (!tipAmount || parseFloat(tipAmount) <= 0) {
      toast.error('Enter a valid amount');
      return;
    }

    setTipping(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const tx = await signer.sendTransaction({
        to: walletAddress,
        value: ethers.parseEther(tipAmount),
      });
      toast.loading('Sending tip…', { id: 'tip' });
      await tx.wait();
      toast.success(`Tipped ${tipAmount} ETH to @${username}!`, { id: 'tip' });
      setShowTip(false);
    } catch (error) {
      console.error('Tip error:', error);
      toast.error(error.shortMessage || error.message || 'Tip failed', { id: 'tip' });
    } finally {
      setTipping(false);
    }
  };

  const openList = async (type) => {
    setListModal(type);
    setListLoading(true);
    try {
      const id = profile.id || walletAddress;
      const { data } = type === 'followers' ? await getFollowers(id) : await getFollowing(id);
      setListUsers(data || []);
    } catch {
      setListUsers([]);
    } finally {
      setListLoading(false);
    }
  };

  return (
    <>
      <div>
        {/* Cover */}
        <div
          className="h-40 md:h-52 bg-primary-800"
          style={
            coverImage
              ? { backgroundImage: `url(${coverImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : undefined
          }
        />

        <div className="px-4 pb-4">
          {/* Avatar + actions row */}
          <div className="flex items-end justify-between -mt-14 md:-mt-16 mb-3">
            {profileImage ? (
              <img
                src={profileImage}
                alt=""
                className="w-28 h-28 md:w-32 md:h-32 rounded-full object-cover border-4 border-white dark:border-black bg-white dark:bg-black"
              />
            ) : (
              <div className="w-28 h-28 md:w-32 md:h-32 rounded-full border-4 border-white dark:border-black bg-primary-600 flex items-center justify-center">
                <span className="text-white font-bold text-4xl">
                  {(username?.[0] || '?').toUpperCase()}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2 mb-2">
              {isOwnProfile ? (
                <Button onClick={() => setShowEditModal(true)}>Edit Profile</Button>
              ) : (
                <>
                  {/* Message (chat) button */}
                  <button
                    onClick={handleMessage}
                    disabled={openingChat}
                    className="p-2.5 rounded-full border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-dark-800 transition-colors disabled:opacity-50"
                    aria-label="Message"
                    title="Message"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </button>

                  {/* Tip button */}
                  <button
                    onClick={() => setShowTip(true)}
                    className="p-2.5 rounded-full border border-gray-300 dark:border-gray-600 text-amber-600 dark:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                    aria-label="Tip"
                    title="Tip creator"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </button>

                  {(profile.is_creator || profile.isCreator) && (
                    <BuyKeyButton
                      creatorId={profile.id}
                      wallet={walletAddress}
                      keyPrice={profile.key_price}
                      size="sm"
                    />
                  )}

                  <FollowButton
                    userId={profile.id || walletAddress}
                    initialFollowing={profile.isFollowing}
                    onChange={(_, count) => setFollowersCount(count)}
                  />
                </>
              )}
            </div>
          </div>

          {/* Name / handle */}
          <div>
            <h1 className="text-xl font-extrabold text-gray-900 dark:text-white flex items-center gap-1.5">
              {displayName}
              {profile.verified && <VerifiedBadge />}
            </h1>
            <p className="text-gray-500">
              @{username}
              {walletAddress && (
                <span className="ml-2 text-xs bg-gray-100 dark:bg-dark-800 px-2 py-0.5 rounded-full">
                  {shortenAddress(walletAddress)}
                </span>
              )}
            </p>
          </div>

          {profile.bio && (
            <p className="mt-3 text-gray-900 dark:text-white whitespace-pre-wrap">{profile.bio}</p>
          )}

          {/* Meta row */}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-gray-500 text-sm">
            {joined && (
              <span className="flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Joined {format(new Date(joined), 'MMMM yyyy')}
              </span>
            )}
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              {formatNumber(profile.impression_count ?? profile.impressionCount ?? 0)} impressions
            </span>
          </div>

          {/* Following / Followers */}
          <div className="mt-3 flex items-center gap-5 text-sm">
            <button onClick={() => openList('following')} className="hover:underline">
              <span className="font-extrabold text-gray-900 dark:text-white">
                {formatNumber(profile.followingCount || 0)}
              </span>
              <span className="text-gray-500 ml-1">Following</span>
            </button>
            <button onClick={() => openList('followers')} className="hover:underline">
              <span className="font-extrabold text-gray-900 dark:text-white">
                {formatNumber(followersCount)}
              </span>
              <span className="text-gray-500 ml-1">Followers</span>
            </button>
          </div>
        </div>
      </div>

      {/* Followers / Following modal */}
      {listModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50"
          onClick={() => setListModal(null)}
        >
          <div
            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full max-h-[70vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-dark-600">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white capitalize">{listModal}</h3>
              <button
                onClick={() => setListModal(null)}
                className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-dark-700 text-gray-500"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              {listLoading ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
                </div>
              ) : listUsers.length === 0 ? (
                <p className="text-center text-gray-500 py-8">Nothing here yet</p>
              ) : (
                listUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setListModal(null);
                      navigate(`/profile/${u.wallet_address || u.id}`);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-dark-700 text-left transition-colors"
                  >
                    <img
                      src={u.profile_image_url || `https://ui-avatars.com/api/?name=${u.username || 'User'}&background=random`}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
                        {u.display_name || u.username}
                        {u.verified && <VerifiedBadge size="sm" />}
                      </p>
                      <p className="text-sm text-gray-500 truncate">@{u.username}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showEditModal && (
        <EditProfile
          profile={profile}
          onClose={() => setShowEditModal(false)}
          onUpdated={onProfileUpdated}
        />
      )}

      {/* Tip modal */}
      {showTip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50"
          onClick={() => setShowTip(false)}
        >
          <div
            className="bg-white dark:bg-dark-800 rounded-2xl max-w-sm w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold mb-1 text-gray-900 dark:text-white">Tip @{username}</h3>
            <p className="text-sm text-gray-500 mb-4">Send ETH straight to this creator's wallet.</p>
            <div className="flex gap-2 mb-4">
              {['0.001', '0.005', '0.01'].map((amt) => (
                <button
                  key={amt}
                  onClick={() => setTipAmount(amt)}
                  className={`flex-1 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                    tipAmount === amt
                      ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                      : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  {amt}
                </button>
              ))}
            </div>
            <input
              type="number"
              step="0.0001"
              min="0"
              value={tipAmount}
              onChange={(e) => setTipAmount(e.target.value)}
              placeholder="Amount (ETH)"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg mb-4 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowTip(false)}
                className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleTip}
                disabled={tipping}
                className="flex-1 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold disabled:opacity-50"
              >
                {tipping ? 'Sending…' : 'Send Tip'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ProfileHeader;
