import { processProfileImage, processPostMedia, validateImageFile } from '../../utils/imageProcessor.js';
import { updateProfileImage } from '../users/user.service.js';

export const uploadProfileImage = async (file, walletAddress) => {
  try {
    validateImageFile(file);
    
    const processedImages = await processProfileImage(file.buffer, walletAddress);
    
    // Use the 128x128 as the main profile image
    const mainImage = processedImages.find(img => img.size === '128x128');
    
    const updatedUser = await updateProfileImage(walletAddress, mainImage.url);
    
    return {
      user: updatedUser,
      images: processedImages,
    };
  } catch (error) {
    throw error;
  }
};

export const uploadPostMedia = async (file, postId) => {
  try {
    validateImageFile(file);
    
    const processedImages = await processPostMedia(file.buffer, postId);
    
    return processedImages;
  } catch (error) {
    throw error;
  }
};
