import { useNavigate } from 'react-router-dom';
import { shortenAddress, formatNumber } from '../../utils/formatters';
import VerifiedBadge from '../common/VerifiedBadge';
import FollowButton from '../common/FollowButton';
import BuyKeyButton from '../common/BuyKeyButton';

// A single creator row — responsive and mobile-friendly (no grid cramping)
const CreatorCard = ({ creator }) => {
  const navigate = useNavigate();

  const username = creator.username;
  const displayName = creator.display_name || creator.displayName || username;
  const wallet = creator.wallet_address || creator.walletAddress;
  const avatar = creator.profile_image_url || creator.profileImageUrl;
  const impressions = creator.impression_count ?? creator.impressionCount ?? 0;
  const keyPrice = creator.key_price || creator.keyPrice;

  const goToProfile = () => navigate(`/profile/${wallet || creator.id}`);

  return (
    <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 dark:border-dark-700 hover:bg-gray-50 dark:hover:bg-dark-900/50 transition-colors">
      <button onClick={goToProfile} className="flex-shrink-0">
        {avatar ? (
          <img src={avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-primary-600 flex items-center justify-center text-white text-lg font-bold">
            {(username?.[0] || '?').toUpperCase()}
          </div>
        )}
      </button>

      <button onClick={goToProfile} className="flex-1 min-w-0 text-left">
        <p className="font-bold text-gray-900 dark:text-white truncate flex items-center gap-1">
          {displayName}
          {creator.verified && <VerifiedBadge size="sm" />}
        </p>
        <p className="text-sm text-gray-500 truncate">
          @{username}{wallet ? ` · ${shortenAddress(wallet)}` : ''}
        </p>
        {creator.bio && (
          <p className="text-sm text-gray-600 dark:text-gray-400 truncate">{creator.bio}</p>
        )}
        {/* Stat pills */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {formatNumber(impressions)}
          </span>
          {keyPrice && (
            <span className="flex items-center gap-1 text-primary-600 dark:text-primary-400 font-medium">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
              {keyPrice} ETH
            </span>
          )}
        </div>
      </button>

      <div className="flex-shrink-0 flex flex-col items-stretch gap-2">
        <BuyKeyButton
          creatorId={creator.id}
          wallet={wallet}
          keyPrice={keyPrice}
          size="sm"
        />
        <FollowButton userId={creator.id} initialFollowing={creator.isFollowing} size="sm" />
      </div>
    </div>
  );
};

export default CreatorCard;
