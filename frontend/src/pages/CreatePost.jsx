import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPost, uploadImage } from '../services/api';
import Input from '../components/common/Input';
import Button from '../components/common/Button';
import { validatePostContent } from '../utils/validators';
import toast from 'react-hot-toast';

const isVideoUrl = (url) => /\.(mp4|webm|mov|ogg)(\?|$)/i.test(url);

const CreatePost = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [media, setMedia] = useState([]); // [{ url, type }]
  const [formData, setFormData] = useState({
    content: '',
    isPremium: false,
    price: '',
  });
  const [errors, setErrors] = useState({});

  const handleFiles = async (files) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    if (media.length + list.length > 4) {
      toast.error('You can attach up to 4 items per post');
      return;
    }

    setUploading(true);
    try {
      for (const file of list) {
        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        if (!isImage && !isVideo) {
          toast.error(`${file.name}: only images and videos are allowed`);
          continue;
        }
        if (file.size > 50 * 1024 * 1024) {
          toast.error(`${file.name} is too large (max 50MB)`);
          continue;
        }

        const fd = new FormData();
        fd.append('image', file); // backend field name is "image" for all media
        const { data } = await uploadImage(fd);
        setMedia((prev) => [...prev, { url: data.url, type: data.type || (isVideo ? 'video' : 'image') }]);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.error || 'Failed to upload media');
    } finally {
      setUploading(false);
    }
  };

  const removeMedia = (index) => {
    setMedia((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});

    const contentError = validatePostContent(formData.content);
    if (contentError && media.length === 0) {
      setErrors({ content: contentError });
      return;
    }

    if (formData.isPremium && (!formData.price || parseFloat(formData.price) <= 0)) {
      setErrors({ price: 'Please enter a valid price' });
      return;
    }

    setLoading(true);
    try {
      await createPost({
        content: formData.content,
        mediaHash: '',
        mediaUrls: media.map((m) => m.url),
        isPremium: formData.isPremium,
        price: formData.isPremium ? formData.price : '0',
      });

      toast.success('Post created successfully!');
      navigate('/');
    } catch (error) {
      console.error('Error creating post:', error);
      toast.error(error.response?.data?.error || 'Failed to create post');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="flex items-center space-x-4 mb-6">
        <button
          onClick={() => navigate('/')}
          className="p-2 hover:bg-gray-100 dark:hover:bg-dark-800 rounded-full transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Create Post</h1>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-600 rounded-xl p-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              What's on your mind?
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData({ ...formData, content: e.target.value })}
              placeholder="Share something amazing..."
              rows={6}
              maxLength={1000}
              className="w-full px-4 py-3 bg-white dark:bg-dark-900 border border-gray-300 dark:border-dark-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
            />
            {errors.content && (
              <p className="text-red-500 text-sm mt-1">{errors.content}</p>
            )}
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              {formData.content.length} / 1000 characters
            </p>
          </div>

          {/* Media previews */}
          {media.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {media.map((m, i) => (
                <div key={i} className="relative rounded-lg overflow-hidden bg-black/5 dark:bg-white/5">
                  {m.type === 'video' ? (
                    <video src={m.url} className="w-full h-40 object-cover" controls />
                  ) : (
                    <img src={m.url} alt="" className="w-full h-40 object-cover" />
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(i)}
                    className="absolute top-1.5 right-1.5 w-7 h-7 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center"
                    aria-label="Remove"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add media */}
          <div className="flex items-center gap-3">
            <label
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-dark-600 cursor-pointer text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-colors ${
                uploading || media.length >= 4 ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm font-medium">{uploading ? 'Uploading…' : 'Add photo / video'}</span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                disabled={uploading || media.length >= 4}
                onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
              />
            </label>
            <span className="text-xs text-gray-400">Up to 4 items · images or short video</span>
          </div>

          <div className="border-t border-gray-200 dark:border-dark-600 pt-4">
            <div className="flex items-center space-x-3">
              <input
                type="checkbox"
                id="isPremium"
                checked={formData.isPremium}
                onChange={(e) => setFormData({ ...formData, isPremium: e.target.checked })}
                className="w-5 h-5 text-primary-600 bg-white dark:bg-dark-700 border-gray-300 dark:border-dark-600 rounded focus:ring-primary-500"
              />
              <label htmlFor="isPremium" className="text-gray-900 dark:text-white font-medium">
                Make this a premium post (fans pay to unlock)
              </label>
            </div>
          </div>

          {formData.isPremium && (
            <div>
              <Input
                label="Unlock price (ETH)"
                type="number"
                step="0.0001"
                min="0"
                placeholder="0.01"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                error={errors.price}
                helperText="What fans pay in ETH to unlock this post"
              />
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-dark-600">
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigate('/')}
              disabled={loading || uploading}
            >
              Cancel
            </Button>
            <Button type="submit" loading={loading} disabled={uploading}>
              Publish Post
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default CreatePost;
