import { ethers } from 'ethers';

export const generateNonce = () => {
  return Math.floor(Math.random() * 1000000).toString();
};

export const verifySignature = (message, signature, expectedAddress) => {
  try {
    const recoveredAddress = ethers.verifyMessage(message, signature);
    return recoveredAddress.toLowerCase() === expectedAddress.toLowerCase();
  } catch (error) {
    console.error('Signature verification error:', error);
    return false;
  }
};

export const createSignatureMessage = (walletAddress, nonce) => {
  return `Sign this message to authenticate with TribeChat.\n\nWallet: ${walletAddress}\nNonce: ${nonce}`;
};
