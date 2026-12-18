import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, ImagePlus, Loader2, Trash2, Video } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { FALLBACK_COURSE_IMAGE, formatPrice, getErrorMessage } from '../utils/format';

export function AdminCourse() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [course, setCourse] = useState(location.state?.course || null);
  const [loading, setLoading] = useState(!location.state?.course);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [title, setTitle] = useState(location.state?.course?.title || '');
  const [description, setDescription] = useState(location.state?.course?.description || '');
  const [price, setPrice] = useState(location.state?.course?.price ?? 0);
  const [imageLink, setImageLink] = useState(location.state?.course?.image || '');
  const [published, setPublished] = useState(Boolean(location.state?.course?.published));

  useEffect(() => {
    if (location.state?.course) return;

    let cancelled = false;
    api
      .get(`/admin/courses/${courseId}`)
      .then((res) => {
        if (cancelled) return;
        const fetched = res.data.course;
        setCourse(fetched);
        setTitle(fetched.title || '');
        setDescription(fetched.description || '');
        setPrice(fetched.price ?? 0);
        setImageLink(fetched.image || '');
        setPublished(Boolean(fetched.published));
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Failed to fetch course details.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, location.state]);

  const handleSave = async (e) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!title.trim()) {
      toast.error('Course title is required.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      toast.error('Price must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.put(`/admin/courses/${courseId}`, {
        title: title.trim(),
        description: description.trim(),
        price: numericPrice,
        image: imageLink.trim(),
        published,
      });
      const updated = res.data.course;
      setCourse(updated);
      setImageLink(updated.image || '');
      toast.success('Course details saved.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update course.'));
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Thumbnail must be under 10 MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const sigRes = await api.post('/admin/upload-signature', { resourceType: 'image' });
      const { signature, timestamp, api_key, cloud_name, folder, type } = sigRes.data;

      const formData = new FormData();
      formData.append('file', file);
      formData.append('api_key', api_key);
      formData.append('timestamp', timestamp);
      formData.append('signature', signature);
      formData.append('folder', folder);
      formData.append('type', type || 'upload');

      const uploadRes = await axios.post(
        `https://api.cloudinary.com/v1_1/${cloud_name}/image/upload`,
        formData
      );
      setImageLink(uploadRes.data.secure_url);
      toast.success('Thumbnail uploaded. Click Save Changes to apply.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload thumbnail.'));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/admin/courses/${courseId}`);
      toast.success('Course deleted successfully.');
      navigate('/admin/your-courses');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete course.'));
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-500 gap-2">
        <Loader2 size={18} className="animate-spin text-indigo-600" />
        Loading course...
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="text-center py-24 px-4">
        <p className="text-rose-600 dark:text-rose-400 text-sm font-medium mb-4">
          {error || 'Course not found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/admin/your-courses')}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
        >
          Back to Creator Hub
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-14 animate-fade-in text-left">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-7 px-5 sm:px-8 mb-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/admin/your-courses')}
              className="p-2 bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 transition shrink-0"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                Edit Course
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Update pricing, thumbnail, description, and visibility.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate(`/admin/course/${courseId}/content`, { state: { course } })}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
            >
              <Video size={15} /> Manage Content
            </button>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/60 transition"
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Live Card Preview */}
          <div className="lg:col-span-4 lg:sticky lg:top-8">
            <div className="mb-2.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Live Preview
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="relative aspect-video bg-slate-100 dark:bg-slate-800">
                <img
                  src={imageLink || FALLBACK_COURSE_IMAGE}
                  alt={title}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FALLBACK_COURSE_IMAGE;
                  }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-slate-900/80 text-white px-2.5 py-1 rounded-full text-[11px] font-semibold">
                  {published ? 'Live' : 'Draft'}
                </div>
                <div className="absolute top-3 right-3 bg-white/95 dark:bg-slate-900/90 text-slate-900 dark:text-white px-2.5 py-1 rounded-full text-xs font-bold">
                  {formatPrice(price)}
                </div>
              </div>
              <div className="p-4">
                <h3 className="font-bold text-slate-900 dark:text-white line-clamp-1">
                  {title || 'Course Title'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 min-h-[2rem]">
                  {description || 'No description added yet.'}
                </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Course Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Describe what learners will gain from this course..."
                className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-y"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Price (INR)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full sm:max-w-xs h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Thumbnail
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={imageLink}
                  onChange={(e) => setImageLink(e.target.value)}
                  placeholder="https://... or upload an image"
                  className="flex-1 h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
                <label className="shrink-0 h-11 px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    disabled={uploadingImage}
                    className="sr-only"
                  />
                  {uploadingImage ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                  {uploadingImage ? 'Uploading...' : 'Upload Image'}
                </label>
              </div>
            </div>

            <div className="py-4 border-y border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Published</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Visible in the public catalog for learners to enroll.
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-12 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-6" />
              </label>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="flex-1 h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {saving && <Loader2 size={16} className="animate-spin" />}
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/your-courses')}
                className="px-6 h-11 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition"
              >
                Back
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={showDeleteModal}
        title="Delete Course"
        message={
          <>
            Permanently delete <strong className="text-slate-900 dark:text-white">{title}</strong>?
            All sections, videos, comments, and media will be removed.
          </>
        }
        confirmLabel="Permanently Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setShowDeleteModal(false)}
      />
    </div>
  );
}
