import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { Plus, ImagePlus, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { getErrorMessage } from '../utils/format';

export default function AddCourse({ setCourses }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [image, setImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving && !uploadingImage) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, uploadingImage]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setPrice('0');
    setImage('');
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
      setImage(uploadRes.data.secure_url);
      toast.success('Thumbnail uploaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload thumbnail.'));
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleCreate = async (published) => {
    const trimmedTitle = title.trim();
    const numericPrice = Number(price);

    if (!trimmedTitle) {
      toast.error('Please enter a course title.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      toast.error('Price must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/admin/courses', {
        title: trimmedTitle,
        description: description.trim(),
        price: numericPrice,
        image: image.trim(),
        published,
      });

      toast.success(published ? 'Course published!' : 'Course saved as draft.');
      if (setCourses) {
        if (res.data.course) {
          setCourses((prev) => [res.data.course, ...prev]);
        } else {
          const updated = await api.get('/admin/courses');
          setCourses(updated.data.courses || []);
        }
      }
      resetForm();
      setOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to create course.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-600/20 transition active:scale-[0.98]"
      >
        <Plus size={18} />
        New Course
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in"
            onClick={() => !saving && !uploadingImage && setOpen(false)}
          >
            <div
              className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-7 relative shadow-2xl max-h-[92vh] overflow-y-auto text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={saving || uploadingImage}
                onClick={() => setOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Close"
              >
                <X size={18} />
              </button>

              <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Create Course
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
                Start with the basics — you can add sections and videos next.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Course Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Node.js APIs from Scratch"
                    autoFocus
                    className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={3}
                    placeholder="What will students build or learn in this course?"
                    className="w-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl p-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Price (₹) — set 0 for free
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Thumbnail
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder="Paste image URL or upload"
                      className="flex-1 h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                    <label className="relative shrink-0 h-11 px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="sr-only"
                      />
                      {uploadingImage ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
                      {uploadingImage ? 'Uploading...' : 'Upload'}
                    </label>
                  </div>
                  {image && (
                    <div className="mt-2.5 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video max-h-36 bg-slate-100 dark:bg-slate-950">
                      <img src={image} alt="Thumbnail preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3">
                  <button
                    type="button"
                    disabled={saving || uploadingImage}
                    onClick={() => handleCreate(false)}
                    className="h-11 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition disabled:opacity-50"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving || uploadingImage}
                    onClick={() => handleCreate(true)}
                    className="h-11 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {saving && <Loader2 size={15} className="animate-spin" />}
                    Publish Now
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
