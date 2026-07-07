import { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';

const ConnectWalletPrompt = ({ isOpen, onClose, onSuccess }) => {
  const [account, setAccount] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [linking, setLinking] = useState(false);

  // Check for existing connection when modal opens
  useEffect(() => {
    if (isOpen) {
      checkExistingConnection();
    }
  }, [isOpen]);

  const checkExistingConnection = async () => {
    if (typeof window.ethereum === 'undefined') return;

    try {
      const accounts = await window.ethereum.request({ 
        method: 'eth_accounts' 
      });
      
      if (accounts.length > 0) {
        console.log('Found existing connection:', accounts[0]);
        setAccount(accounts[0]);
      }
    } catch (error) {
      console.error('Check connection error:', error);
    }
  };

  if (!isOpen) return null;

  const connectWallet = async () => {
    console.log('Connect wallet clicked!');
    
    if (typeof window.ethereum === 'undefined') {
      toast.error('MetaMask is not installed. Please install MetaMask extension.');
      window.open('https://metamask.io/download/', '_blank');
      return;
    }

    try {
      setIsConnecting(true);
      console.log('Requesting accounts...');
      
      const accounts = await window.ethereum.request({ 
        method: 'eth_requestAccounts' 
      });
      
      console.log('Accounts:', accounts);
      
      if (accounts.length > 0) {
        setAccount(accounts[0]);
        toast.success('Wallet connected!');
      }
    } catch (error) {
      console.error('Connect wallet error:', error);
      if (error.code === 4001) {
        toast.error('You rejected the connection');
      } else {
        toast.error('Failed to connect wallet: ' + error.message);
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const linkWalletToAccount = async () => {
    if (!account) {
      toast.error('No wallet connected');
      return;
    }

    try {
      setLinking(true);
      console.log('Linking wallet:', account);
      
      const token = localStorage.getItem('authToken');
      console.log('Token exists:', !!token);
      
      if (!token) {
        toast.error('No authentication token found. Please login again.');
        return;
      }

      // Direct API call with proper headers
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/users/profile`,
        { walletAddress: account },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Link response:', response.data);
      
      // Update localStorage user
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const updatedUser = { ...currentUser, walletAddress: account };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      
      toast.success('Wallet linked successfully!');
      
      // Wait a bit before closing and refreshing
      setTimeout(() => {
        if (onSuccess) onSuccess();
        onClose();
        window.location.reload();
      }, 1000);
      
    } catch (error) {
      console.error('Link wallet error:', error);
      console.error('Error response:', error.response?.data);
      toast.error(error.response?.data?.error || error.response?.data?.message || 'Failed to link wallet');
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white dark:bg-dark-800 rounded-xl max-w-md w-full p-6 relative">
        {/* Close button */}
        <button
          onClick={onClose}
          disabled={linking}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-50"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          </div>

          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            Link Your Wallet
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Connect your wallet to buy keys, tip creators, and access premium content
          </p>

          {account && (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 mb-6">
              <p className="text-sm text-green-800 dark:text-green-400 font-medium">
                Wallet Connected
              </p>
              <p className="text-xs text-green-600 dark:text-green-500 mt-1 font-mono break-all">
                {account}
              </p>
            </div>
          )}

          <div className="space-y-3">
            {!account ? (
              <button
                onClick={connectWallet}
                disabled={isConnecting}
                className="w-full px-6 py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg font-semibold transition-colors"
              >
                {isConnecting ? 'Connecting...' : 'Connect MetaMask'}
              </button>
            ) : (
              <button
                onClick={linkWalletToAccount}
                disabled={linking}
                className="w-full px-6 py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg font-semibold transition-colors"
              >
                {linking ? 'Linking...' : 'Link Wallet to Account'}
              </button>
            )}
            
            <button
              onClick={onClose}
              disabled={isConnecting || linking}
              className="w-full px-6 py-3 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
            Make sure you're using the correct wallet
          </p>
        </div>
      </div>
    </div>
  );
};

export default ConnectWalletPrompt;
