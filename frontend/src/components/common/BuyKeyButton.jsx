import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ethers } from 'ethers';
import toast from 'react-hot-toast';
import { getCreatorKey, holdsKey as holdsKeyApi, buyKey } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

// Buy a creator's key(s). Shows supply remaining and lets the buyer pick a
// quantity. Reusable on the marketplace, profiles, and locked premium posts.
const BuyKeyButton = ({ creatorId, wallet, keyPrice, size = 'md', onBought }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [owned, setOwned] = useState(0);
  const [price, setPrice] = useState(keyPrice);
  const [wal, setWal] = useState(wallet);
  const [supply, setSupply] = useState(0);       // 0 = unlimited
  const [remaining, setRemaining] = useState(null); // null = unlimited
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState(1);

  const isOwn = user && creatorId && (user.id === creatorId);

  const loadKey = async () => {
    if (!creatorId) return;
    try {
      const { data } = await getCreatorKey(creatorId);
      setPrice((p) => p || data.keyPrice);
      setWal((w) => w || data.walletAddress);
      setSupply(data.keySupply || 0);
      setRemaining(data.keysRemaining); // null when unlimited
    } catch { /* ignore */ }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadKey();
      if (user && creatorId && !isOwn) {
        try {
          const { data } = await holdsKeyApi(creatorId);
          if (!cancelled) setOwned(data.amount || 0);
        } catch { /* ignore */ }
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatorId, user]);

  if (!creatorId || isOwn) return null;

  const sizeCls = size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2';
  const limited = remaining !== null && remaining !== undefined;
  const soldOut = limited && remaining <= 0;
  const maxQty = limited ? remaining : 999;
  const unitPrice = parseFloat(price || '0.001');
  const total = (unitPrice * qty).toFixed(6).replace(/\.?0+$/, '');

  const openPicker = (e) => {
    e.stopPropagation();
    if (!user) {
      toast.error('Please login to buy keys');
      navigate('/login');
      return;
    }
    setQty(1);
    setOpen(true);
  };

  const confirmBuy = async (e) => {
    e.stopPropagation();
    if (!window.ethereum) { toast.error('MetaMask is required'); return; }
    if (!wal) { toast.error("This creator hasn't linked a wallet yet"); return; }
    const n = Math.max(1, Math.min(parseInt(qty) || 1, maxQty));

    setBusy(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const perKeyWei = ethers.parseEther(String(price || '0.001'));
      const totalWei = perKeyWei * BigInt(n);
      const tx = await signer.sendTransaction({ to: wal, value: totalWei });
      toast.loading('Buying keys…', { id: 'buykey' });
      await tx.wait();
      await buyKey(creatorId, { txHash: tx.hash, amount: n, pricePaid: ethers.formatEther(totalWei) });
      toast.success(`Bought ${n} key${n > 1 ? 's' : ''}!`, { id: 'buykey' });
      setOwned((o) => o + n);
      setOpen(false);
      await loadKey(); // refresh remaining
      onBought?.();
    } catch (err) {
      toast.error(err.shortMessage || err.response?.data?.error || err.message || 'Failed to buy key', { id: 'buykey' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <div className="flex flex-col items-end">
        {owned > 0 && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-600 dark:text-green-400">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
            {owned} owned
          </span>
        )}
        {limited && (
          <span className={`text-[11px] ${soldOut ? 'text-red-500' : 'text-gray-500'}`}>
            {soldOut ? 'Sold out' : `${remaining}/${supply} left`}
          </span>
        )}
      </div>

      <button
        onClick={openPicker}
        disabled={busy || soldOut}
        className={`${sizeCls} rounded-full font-bold bg-primary-600 hover:bg-primary-700 text-white transition-colors disabled:opacity-50`}
      >
        {soldOut ? 'Sold out' : `${owned > 0 ? 'Buy more' : 'Buy Key'}${price ? ` · ${price} ETH` : ''}`}
      </button>

      {/* Quantity picker modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50"
          onClick={(e) => { e.stopPropagation(); setOpen(false); }}
        >
          <div
            className="bg-white dark:bg-dark-800 rounded-2xl max-w-xs w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white mb-1">Buy keys</h3>
            <p className="text-sm text-gray-500 mb-4">
              {price} ETH each{limited ? ` · ${remaining} of ${supply} left` : ' · unlimited supply'}
            </p>

            <div className="flex items-center justify-center gap-4 mb-4">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-10 h-10 rounded-full border border-gray-300 dark:border-gray-600 text-xl font-bold text-gray-900 dark:text-white"
              >
                −
              </button>
              <input
                type="number"
                min="1"
                max={maxQty}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Math.min(parseInt(e.target.value) || 1, maxQty)))}
                className="w-20 text-center text-2xl font-bold bg-transparent text-gray-900 dark:text-white outline-none"
              />
              <button
                onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                className="w-10 h-10 rounded-full border border-gray-300 dark:border-gray-600 text-xl font-bold text-gray-900 dark:text-white"
              >
                +
              </button>
            </div>

            <p className="text-center text-sm text-gray-600 dark:text-gray-300 mb-4">
              Total: <span className="font-bold text-gray-900 dark:text-white">{total} ETH</span>
            </p>

            <div className="flex gap-3">
              <button
                onClick={(e) => { e.stopPropagation(); setOpen(false); }}
                className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white rounded-lg font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={confirmBuy}
                disabled={busy}
                className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-semibold disabled:opacity-50"
              >
                {busy ? 'Buying…' : `Buy ${qty}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyKeyButton;
