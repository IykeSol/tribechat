import { useWeb3 } from '../contexts/Web3Context';
import { useAuth } from '../contexts/AuthContext';
import { useCallback } from 'react';
import toast from 'react-hot-toast';

export const useWallet = () => {
  const { account, isConnected, connectWallet, disconnectWallet, isConnecting } = useWeb3();
  const { isAuthenticated, authenticate, logout } = useAuth();

  const connect = useCallback(async () => {
    try {
      const address = await connectWallet();

      if (!isAuthenticated) {
        // Pass the address directly — the account state hasn't updated yet
        const success = await authenticate(address);
        if (!success) {
          disconnectWallet();
        }
      }
    } catch (error) {
      console.error('Connection error:', error);
      toast.error('Failed to connect wallet');
    }
  }, [connectWallet, authenticate, isAuthenticated, disconnectWallet]);

  const disconnect = useCallback(() => {
    disconnectWallet();
    logout();
  }, [disconnectWallet, logout]);

  return {
    account,
    isConnected,
    isAuthenticated,
    isConnecting,
    connect,
    disconnect,
  };
};
