import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useContract } from '../hooks/useContract';
import { getMyEarnings, getMyEarningsHistory, enableCreator, getCreatorKey } from '../services/api';
import Button from '../components/common/Button';
import WalletSettings from '../components/profile/WalletSettings';
import { formatEth, formatDate } from '../utils/formatters';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const { user, refreshProfile } = useAuth();
  const { withdrawEarnings, loading } = useContract();
  const [earnings, setEarnings] = useState(null);
  const [history, setHistory] = useState([]);
  const [keyStats, setKeyStats] = useState(null);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      setLoadingData(true);
      const [earningsRes, historyRes] = await Promise.all([
        getMyEarnings(),
        getMyEarningsHistory(),
      ]);
      setEarnings(earningsRes.data);
      setHistory(historyRes.data);

      // My own key stats (price / issued / sold)
      if (user?.id) {
        try {
          const { data } = await getCreatorKey(user.id);
          setKeyStats(data);
        } catch { /* not a creator yet */ }
      }
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoadingData(false);
    }
  };

  const handleWithdraw = async () => {
    const result = await withdrawEarnings();
    if (result) {
      await fetchData();
    }
  };

  const [enabling, setEnabling] = useState(false);

  const handleIssueKeys = async () => {
    const tier = user?.premium_tier || (user?.verified ? 'premium' : 'free');
    const cap = tier === 'plus' ? 10000000 : tier === 'premium' ? 1000000 : 1000;
    const tierLabel = tier === 'plus' ? 'Premium Plus' : tier === 'premium' ? 'Premium' : 'free';
    const supplyStr = prompt(
      `How many keys do you want to issue? (max ${cap.toLocaleString()} for ${tierLabel} creators)`,
      keyStats?.keySupply || '100'
    );
    if (supplyStr === null) return;
    const supply = parseInt(supplyStr);
    if (isNaN(supply) || supply < 0) {
      toast.error('Please enter a valid number of keys');
      return;
    }

    const price = prompt(
      'Set your key price in ETH (supporters pay this to unlock your premium posts):',
      keyStats?.keyPrice || '0.001'
    );
    if (price === null) return;
    if (isNaN(price) || parseFloat(price) <= 0) {
      toast.error('Please enter a valid price in ETH');
      return;
    }

    setEnabling(true);
    try {
      const { data } = await enableCreator({ keyPrice: price, keySupply: supply });
      toast.success(data.message || 'Keys issued!');
      await refreshProfile?.();
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not issue keys');
    } finally {
      setEnabling(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Creator Dashboard</h1>

      {/* Wallet Settings - Add this first */}
      <div className="mb-8">
        <WalletSettings />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Earnings Card */}
        <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Total Earnings</h2>
          <p className="text-4xl font-bold gradient-text mb-2">
            {earnings ? parseFloat(earnings.earnings || '0').toFixed(4) : '0.0000'} ETH
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tips, key sales, and post unlocks are paid <span className="font-medium">straight to your wallet</span> — no withdrawal needed. This is your all-time total.
          </p>
        </div>

        {/* Creator Keys Card */}
        <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Creator Keys</h2>

          {keyStats?.isCreator ? (
            <div className="grid grid-cols-3 gap-2 mb-4 text-center">
              <div className="bg-gray-50 dark:bg-dark-900 rounded-lg py-3">
                <p className="text-xl font-bold text-gray-900 dark:text-white">{keyStats.keyPrice}</p>
                <p className="text-xs text-gray-500">ETH / key</p>
              </div>
              <div className="bg-gray-50 dark:bg-dark-900 rounded-lg py-3">
                <p className="text-xl font-bold text-gray-900 dark:text-white">
                  {keyStats.keySupply === 0 ? '∞' : keyStats.keySupply}
                </p>
                <p className="text-xs text-gray-500">Issued</p>
              </div>
              <div className="bg-gray-50 dark:bg-dark-900 rounded-lg py-3">
                <p className="text-xl font-bold text-primary-600 dark:text-primary-400">{keyStats.keysSold}</p>
                <p className="text-xs text-gray-500">Sold</p>
              </div>
            </div>
          ) : (
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Issue keys so supporters can unlock your premium posts (needs {5} impressions).
            </p>
          )}

          <Button
            onClick={handleIssueKeys}
            loading={enabling}
            disabled={!user?.walletAddress}
            variant="primary"
            className="w-full"
          >
            {keyStats?.isCreator ? 'Update Keys' : 'Issue Keys'}
          </Button>
        </div>
      </div>

      {/* Earnings History */}
      <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Earnings History</h2>
        
        {history.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-center py-8">No earnings yet</p>
        ) : (
          <div className="space-y-3">
            {history.map((record, index) => (
              <div
                key={index}
                className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-dark-600 last:border-0"
              >
                <div>
                  <p className="text-gray-900 dark:text-white font-medium">{record.source}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{formatDate(record.timestamp)}</p>
                </div>
                <p className="text-green-600 dark:text-green-500 font-bold">+{record.amount} ETH</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
