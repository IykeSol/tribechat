import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useWallet } from '../../hooks/useWallet';
import Button from '../common/Button';
import ConnectWalletPrompt from '../wallet/ConnectWalletPrompt';

const WalletSettings = () => {
  const { user, refreshProfile } = useAuth();
  const [showConnectWallet, setShowConnectWallet] = useState(false);

  // Check if walletAddress is a valid Ethereum address (starts with 0x and 42 chars)
  const isValidWallet = user?.walletAddress?.startsWith('0x') && user?.walletAddress?.length === 42;
  const hasWallet = isValidWallet;

  return (
    <>
      <div className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-lg p-6">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          Wallet Connection
        </h3>

        {hasWallet ? (
          <div className="space-y-4">
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <div className="flex items-center space-x-3">
                <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <div className="flex-1">
                  <p className="font-medium text-green-800 dark:text-green-400">
                    Wallet Connected
                  </p>
                  <p className="text-sm text-green-600 dark:text-green-500 font-mono mt-1">
                    {user.walletAddress.slice(0, 8)}...{user.walletAddress.slice(-6)}
                  </p>
                </div>
              </div>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Your wallet is linked. You can now buy keys, tip creators, and access premium content.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
              <div className="flex items-start space-x-3">
                <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <div>
                  <p className="font-medium text-yellow-800 dark:text-yellow-400">
                    Wallet Not Connected
                  </p>
                  <p className="text-sm text-yellow-700 dark:text-yellow-500 mt-1">
                    Connect your wallet to unlock all features
                  </p>
                </div>
              </div>
            </div>

            <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
              <li className="flex items-center space-x-2">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Buy and sell creator keys</span>
              </li>
              <li className="flex items-center space-x-2">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Tip your favorite creators</span>
              </li>
              <li className="flex items-center space-x-2">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span>Access premium content</span>
              </li>
            </ul>

            <Button onClick={() => setShowConnectWallet(true)} className="w-full">
              Connect Wallet
            </Button>
          </div>
        )}
      </div>

      <ConnectWalletPrompt
        isOpen={showConnectWallet}
        onClose={() => setShowConnectWallet(false)}
        onSuccess={() => refreshProfile()}
      />
    </>
  );
};

export default WalletSettings;
