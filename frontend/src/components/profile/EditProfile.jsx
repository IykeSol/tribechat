import { useState } from 'react';
import Modal from '../common/Modal';
import Input from '../common/Input';
import Button from '../common/Button';
import { updateProfile, updateUsername, uploadImage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';

const EditProfile = ({ profile, onClose, onUpdated }) => {
  const { refreshProfile } = useAuth();
  const originalUsername = profile.username || '';
  const [formData, setFormData] = useState({
    username: originalUsername,
    displayName: profile.displayName || profile.display_name || '',
    bio: profile.bio || '',
    coverImageUrl: profile.coverImageUrl || profile.cover_image_url || '',
    profileImageUrl: profile.profileImageUrl || profile.profile_image_url || '',
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [coverPreview, setCoverPreview] = useState(profile.coverImageUrl || profile.cover_image_url || '');
  const [profilePreview, setProfilePreview] = useState(profile.profileImageUrl || profile.profile_image_url || '');

  const handleImageUpload = async (file, type) => {
    if (!file) return;

    // Validate file
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be less than 5MB');
      return;
    }

    try {
      setUploading(true);
      
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        if (type === 'cover') {
          setCoverPreview(reader.result);
        } else {
          setProfilePreview(reader.result);
        }
      };
      reader.readAsDataURL(file);

      // Upload to server
      const formDataToSend = new FormData();
      formDataToSend.append('image', file);
      
      const { data } = await uploadImage(formDataToSend);
      
      if (type === 'cover') {
        setFormData({ ...formData, coverImageUrl: data.url });
      } else {
        setFormData({ ...formData, profileImageUrl: data.url });
      }
      
      toast.success('Image uploaded!');
    } catch (error) {
      toast.error('Failed to upload image');
      console.error(error);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      // Username change goes through its own endpoint (uniqueness check)
      const newUsername = formData.username.trim();
      if (newUsername && newUsername !== originalUsername) {
        if (newUsername.length < 3 || newUsername.length > 30 || !/^[a-zA-Z0-9_]+$/.test(newUsername)) {
          toast.error('Username must be 3-30 characters: letters, numbers, underscores only');
          setLoading(false);
          return;
        }
        await updateUsername(newUsername);
      }

      await updateProfile({
        bio: formData.bio,
        displayName: formData.displayName,
        coverImageUrl: formData.coverImageUrl,
        profileImageUrl: formData.profileImageUrl,
      });

      toast.success('Profile updated successfully!');
      await refreshProfile();
      onUpdated?.();
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={true} onClose={onClose} title="Edit Profile">
      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Cover Image Upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Cover Image
          </label>
          <div className="relative">
            <div className="h-32 bg-gradient-to-r from-blue-500 to-blue-600 dark:from-gray-700 dark:to-gray-800 rounded-lg overflow-hidden">
              {coverPreview && (
                <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload(e.target.files[0], 'cover')}
              className="hidden"
              id="cover-upload"
              disabled={uploading}
            />
            <label
              htmlFor="cover-upload"
              className="absolute bottom-2 right-2 px-3 py-1.5 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium cursor-pointer transition-colors"
            >
              {uploading ? 'Uploading...' : 'Change Cover'}
            </label>
          </div>
        </div>

        {/* Profile Image Upload */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Profile Picture
          </label>
          <div className="flex items-center space-x-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-2xl font-bold overflow-hidden">
              {profilePreview ? (
                <img src={profilePreview} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                profile.username?.[0]?.toUpperCase()
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              capture="user"
              onChange={(e) => handleImageUpload(e.target.files[0], 'profile')}
              className="hidden"
              id="profile-upload"
              disabled={uploading}
            />
            <label
              htmlFor="profile-upload"
              className="px-4 py-2 bg-white dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium cursor-pointer transition-colors"
            >
              {uploading ? 'Uploading...' : 'Change Picture'}
            </label>
          </div>
        </div>

        {/* Display name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Display Name
          </label>
          <input
            type="text"
            placeholder="Your name"
            value={formData.displayName}
            onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
            maxLength={50}
            className="w-full px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-white"
          />
        </div>

        {/* Username */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Username
          </label>
          <div className="flex items-center">
            <span className="px-3 py-2 bg-gray-100 dark:bg-gray-800 border border-r-0 border-gray-300 dark:border-gray-600 rounded-l-lg text-gray-500">@</span>
            <input
              type="text"
              placeholder="username"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              maxLength={30}
              className="flex-1 px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-r-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent text-gray-900 dark:text-white"
            />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Letters, numbers, and underscores only
          </p>
        </div>

        {/* Bio */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Bio
          </label>
          <textarea
            placeholder="Tell us about yourself..."
            value={formData.bio}
            onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
            maxLength={160}
            rows={3}
            className="w-full px-4 py-2 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none text-gray-900 dark:text-white"
          />
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {formData.bio.length}/160 characters
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button 
            type="button" 
            variant="secondary" 
            onClick={onClose}
            disabled={loading || uploading}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            loading={loading || uploading}
            disabled={uploading}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default EditProfile;
