import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import { getPremiumStatus, subscribePremium } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import VerifiedBadge from '../components/common/VerifiedBadge';

const Premium = () => {
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [status, setStatus] = useState(null);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    const fetchStatus = async () => {
      if (!user) return;
      try {
        const { data } = await getPremiumStatus();
        setStatus(data);
      } catch {
        // Shown for guests too status stays null
      }
    };
    fetchStatus();
  }, [user]);

  const isPremium = status?.isPremium ?? (status?.verified || user?.verified);
  const daysLeft = status?.daysLeft || 0;
  const currentTier = status?.tier || 'free';
  const plans = status?.plans || [
    { id: 'premium', name: 'Premium', priceEth: '0.01', maxKeys: 1000000 },
    { id: 'plus', name: 'Premium Plus', priceEth: '0.05', maxKeys: 10000000 },
  ];

  const benefits = [
    {
      title: 'Blue tick verification',
      description: 'The verified badge appears next to your name everywhere on the platform.',
      icon: <VerifiedBadge size="lg" />,
    },
    {
      title: '100x key supply',
      description: 'Issue up to 100,000 keys instead of the 1,000 limit for free creators.',
      icon: (
        <svg className="w-6 h-6 text-yellow-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
        </svg>
      ),
    },
    {
      title: 'No impression requirement',
      description: 'Verified creators can issue keys right away and skip the minimum impressions gate.',
      icon: (
        <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
    {
      title: 'Priority ranking',
      description: 'Your profile ranks above unverified creators in Marketplace and Who to follow.',
      icon: (
        <svg className="w-6 h-6 text-orange-500" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
    },
  ];

  const handleSubscribe = async (plan) => {
    if (!user) {
      toast.error('Please login first');
      navigate('/login');
      return;
    }
    if (!window.ethereum) {
      toast.error('MetaMask is required to subscribe');
      return;
    }
    if (!status?.platformAddress) {
      toast.error('Platform payment address not configured');
      return;
    }

    setSubscribing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);

      // Make sure MetaMask is on Sepolia (11155111) wrong network is the
      // usual cause of "could not coalesce error"
      const network = await provider.getNetwork();
      if (network.chainId !== 11155111n) {
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0xaa36a7' }], // 11155111
          });
        } catch {
          toast.error('Please switch MetaMask to the Sepolia test network', { id: 'premium' });
          setSubscribing(false);
          return;
        }
      }

      const signer = await provider.getSigner();
      const tx = await signer.sendTransaction({
        to: status.platformAddress,
        value: ethers.parseEther(plan.priceEth),
      });

      toast.loading('Confirming payment on-chain...', { id: 'premium' });
      await tx.wait();

      const { data } = await subscribePremium(tx.hash, plan.id);
      toast.success(data.message || 'Welcome to Premium!', { id: 'premium' });

      setStatus((prev) => ({ ...prev, verified: true, isPremium: true, tier: plan.id }));
      refreshProfile?.();
    } catch (error) {
      console.error('Premium subscribe error:', error);
      const msg =
        error.response?.data?.error ||
        error.shortMessage ||
        error.info?.error?.message ||
        (error.code === 'INSUFFICIENT_FUNDS' ? 'Not enough Sepolia ETH in your wallet' : null) ||
        error.message ||
        'Subscription failed';
      toast.error(msg, { id: 'premium' });
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="sticky top-14 md:top-0 bg-white/90 dark:bg-black/90 backdrop-blur px-4 py-3 border-b border-gray-200 dark:border-dark-700 z-10">
        <h1 className="text-xl font-extrabold text-gray-900 dark:text-white">Premium</h1>
      </div>

      <div className="px-4 py-8 max-w-xl mx-auto">
        {/* Hero */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-600 mb-4">
            <VerifiedBadge size="lg" className="!text-white" />
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white mb-2">
            {isPremium ? "You're Premium" : 'Get verified. Get more supply.'}
          </h2>
          <p className="text-gray-500 text-lg">
            {isPremium
              ? `${currentTier === 'plus' ? 'Premium Plus' : 'Premium'} active. ${daysLeft} day${daysLeft === 1 ? '' : 's'} left this month.`
              : 'Pick a monthly plan to unlock the blue tick and more key supply.'}
          </p>
        </div>

        {/* Benefits */}
        <div className="space-y-4 mb-10">
          {benefits.map((b) => (
            <div
              key={b.title}
              className="flex items-start gap-4 p-4 rounded-2xl border border-gray-200 dark:border-dark-600 bg-gray-50 dark:bg-dark-800"
            >
              <div className="flex-shrink-0 mt-0.5">{b.icon}</div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-white">{b.title}</h3>
                <p className="text-gray-500 text-sm">{b.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Plans */}
        <div className="grid gap-4 sm:grid-cols-2">
          {plans.map((plan) => {
            const isCurrent = currentTier === plan.id;
            const label = subscribing
              ? 'Processing...'
              : isCurrent
              ? `Renew (+30 days)`
              : currentTier !== 'free'
              ? `Switch to ${plan.name}`
              : 'Subscribe';
            return (
              <div
                key={plan.id}
                className={`rounded-2xl border p-5 flex flex-col ${
                  isCurrent
                    ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/10'
                    : 'border-gray-200 dark:border-dark-600'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{plan.name}</h3>
                  <VerifiedBadge size="sm" />
                  {isCurrent && (
                    <span className="ml-auto text-xs font-bold text-primary-600 dark:text-primary-400">
                      Current · {daysLeft}d left
                    </span>
                  )}
                </div>
                <p className="text-2xl font-extrabold text-gray-900 dark:text-white">
                  {plan.priceEth} ETH
                  <span className="text-sm font-medium text-gray-500"> / month</span>
                </p>
                <p className="text-sm text-gray-500 mt-1 mb-4">
                  Up to <span className="font-semibold text-gray-700 dark:text-gray-300">{plan.maxKeys.toLocaleString()}</span> key supply
                </p>
                <button
                  onClick={() => handleSubscribe(plan)}
                  disabled={subscribing}
                  className={`mt-auto w-full py-2.5 rounded-full font-bold transition-colors disabled:opacity-50 ${
                    isCurrent
                      ? 'border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-dark-800'
                      : 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:opacity-90'
                  }`}
                >
                  {label}
                </button>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-gray-500 mt-4 text-center">
          Monthly plans on Sepolia. Your blue tick activates once the transaction confirms and lasts 30 days.
        </p>
      </div>
    </div>
  );
};

export default Premium;
