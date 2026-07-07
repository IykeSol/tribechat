import { useState, useCallback } from 'react';
import { useWeb3 } from '../contexts/Web3Context';
import * as contractService from '../services/contract';
import toast from 'react-hot-toast';

export const useContract = () => {
  const { account, isConnected } = useWeb3();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const executeTransaction = useCallback(async (fn, successMessage) => {
    if (!isConnected) {
      toast.error('Please connect your wallet');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await fn();
      if (successMessage) {
        toast.success(successMessage);
      }
      return result;
    } catch (err) {
      console.error('Transaction error:', err);
      const errorMessage = err.reason || err.message || 'Transaction failed';
      setError(errorMessage);
      toast.error(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  }, [isConnected]);

  const registerUser = useCallback((name, userType) => {
    return executeTransaction(
      () => contractService.registerUser(name, userType),
      'User registered successfully!'
    );
  }, [executeTransaction]);

  const createPost = useCallback((content, mediaHash, isPremium, price) => {
    return executeTransaction(
      () => contractService.createPostOnChain(content, mediaHash, isPremium, price),
      'Post created successfully!'
    );
  }, [executeTransaction]);

  const purchasePost = useCallback((postId, price) => {
    return executeTransaction(
      () => contractService.purchasePost(postId, price),
      'Post purchased successfully!'
    );
  }, [executeTransaction]);

  const issueKeys = useCallback((amount) => {
    return executeTransaction(
      () => contractService.issueKeys(amount),
      'Keys issued successfully!'
    );
  }, [executeTransaction]);

  const purchaseKeys = useCallback((creatorAddress, amount, totalPrice) => {
    return executeTransaction(
      () => contractService.purchaseKeys(creatorAddress, amount, totalPrice),
      'Keys purchased successfully!'
    );
  }, [executeTransaction]);

  const tipCreator = useCallback((creatorAddress, amount) => {
    return executeTransaction(
      () => contractService.tipCreator(creatorAddress, amount),
      'Tip sent successfully!'
    );
  }, [executeTransaction]);

  const withdrawEarnings = useCallback(() => {
    return executeTransaction(
      () => contractService.withdrawEarnings(),
      'Earnings withdrawn successfully!'
    );
  }, [executeTransaction]);

  return {
    loading,
    error,
    registerUser,
    createPost,
    purchasePost,
    issueKeys,
    purchaseKeys,
    tipCreator,
    withdrawEarnings,
  };
};
