import { createContext, useState, useEffect, useContext } from 'react';
import { useWeb3 } from './Web3Context';
import { getNonce, verifySignature, getMyProfile } from '../services/api';
import { setAuthToken, getAuthToken, setWalletAddress, removeAuthToken, removeWalletAddress } from '../services/storage';
import toast from 'react-hot-toast';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const { account, signMessage, isConnected } = useWeb3();
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Wallet authentication — accepts the address directly to avoid the
  // stale-state race right after connectWallet()
  const authenticate = async (overrideAccount) => {
    try {
      const addr = (overrideAccount || account)?.toLowerCase();
      if (!addr) throw new Error('Wallet not connected');

      const { data: { nonce } } = await getNonce(addr);
      const message = `Sign this message to authenticate with TribeChat.\n\nWallet: ${addr}\nNonce: ${nonce}`;
      const signature = await signMessage(message);
      const { data: { token } } = await verifySignature(addr, signature);

      setAuthToken(token);
      setWalletAddress(addr);
      await fetchUserProfile();
      setIsAuthenticated(true);
      toast.success('Successfully authenticated!');
      return true;
    } catch (error) {
      console.error('Authentication error:', error);
      toast.error(error.response?.data?.error || 'Authentication failed');
      return false;
    }
  };

  const fetchUserProfile = async () => {
    try {
      const { data } = await getMyProfile();
      setUser(data);
      // Also update localStorage for email/Google auth
      localStorage.setItem('user', JSON.stringify(data));
      return data;
    } catch (error) {
      console.error('Error fetching profile:', error);
      setUser(null);
      throw error;
    }
  };

  const refreshProfile = async () => {
    try {
      const updatedUser = await fetchUserProfile();
      toast.success('Profile refreshed!');
      return updatedUser;
    } catch (error) {
      console.error('Error refreshing profile:', error);
      toast.error('Failed to refresh profile');
      return null;
    }
  };

  const logout = () => {
    removeAuthToken();
    removeWalletAddress();
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    setUser(null);
    setIsAuthenticated(false);
    toast.success('Logged out successfully');
    window.location.href = '/login';
  };

  // Initialize auth on mount
  useEffect(() => {
    const initAuth = async () => {
      // Check for email/Google auth first
      const token = localStorage.getItem('authToken');
      const savedUser = localStorage.getItem('user');

      if (token && savedUser) {
        try {
          const userData = JSON.parse(savedUser);
          setUser(userData);
          setIsAuthenticated(true);
          setAuthToken(token);
          
          // Fetch fresh profile data
          try {
            await fetchUserProfile();
          } catch (error) {
            console.log('Using cached user data');
          }
        } catch (error) {
          console.error('Error loading user:', error);
          localStorage.removeItem('authToken');
          localStorage.removeItem('user');
        }
      } else if (getAuthToken() && isConnected) {
        // Fallback to wallet auth
        try {
          await fetchUserProfile();
          setIsAuthenticated(true);
        } catch (error) {
          console.error('Token validation failed:', error);
          logout();
        }
      }
      
      setIsLoading(false);
    };

    initAuth();
  }, [isConnected]);

  const value = {
    user,
    isAuthenticated,
    isLoading,
    authenticate,
    logout,
    setUser, // Expose setUser for callback
    refreshProfile, // Properly expose refreshProfile
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
