import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderPlus } from 'lucide-react';
import { toast } from 'sonner';
import AddCourse from '../components/Add';
import ConfirmModal from '../components/ConfirmModal';
import { Card } from '../ui/Card';
import api from '../api';
import { getErrorMessage, isSilentError, notifyError } from '../utils/format';

export function Yours() {
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    api
      .get('/admin/courses')
      .then((res) => {
        if (!cancelled) setCourses(res.data.courses || []);
      })
      .catch((err) => {
        if (!cancelled && !isSilentError(err)) setError(getErrorMessage(err, 'Unable to load your courses.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/courses/${deleteTarget._id}`);
      setCourses((prev) => prev.filter((c) => c._id !== deleteTarget._id));
      toast.success('Course deleted successfully.');
      setDeleteTarget(null);
    } catch (err) {
      notifyError(err, 'Failed to delete course.');
    } finally {
      setDeleting(false);
    }
  };

  const totalCourses = courses.length;
  const publishedCourses = courses.filter((c) => c.published).length;
  const draftCourses = totalCourses - publishedCourses;

  return (
    <div className="min-h-screen pb-14 animate-fade-in">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-10 px-5 sm:px-8 mb-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Creator Hub
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Build new courses, upload video lessons, and manage draft or live visibility.
            </p>
          </div>
          <AddCourse setCourses={setCourses} />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-3 gap-3 sm:gap-5 mb-8 text-left">
          <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Courses</span>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{totalCourses}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Published</span>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{publishedCourses}</p>
          </div>
          <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">Drafts</span>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">{draftCourses}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
                <div className="p-4 space-y-3">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                  <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="text-center py-16 text-rose-600 dark:text-rose-400 text-sm font-medium">
            {error}
          </div>
        ) : courses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {courses.map((course) => (
              <Card
                key={course._id}
                title={course.title}
                imageLink={course.image}
                price={course.price}
                badge={course.published ? 'Live' : 'Draft'}
                buttons={[
                  {
                    text: 'Manage Content',
                    variant: 'primary',
                    onClick: () => navigate(`/admin/course/${course._id}/content`, { state: { course } }),
                  },
                  {
                    text: 'Edit Details',
                    variant: 'secondary',
                    onClick: () => navigate(`/admin/course/${course._id}`, { state: { course } }),
                  },
                  {
                    text: 'Delete',
                    variant: 'danger',
                    onClick: () => setDeleteTarget(course),
                  },
                ]}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-lg mx-auto text-center">
            <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4">
              <FolderPlus size={26} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              No courses yet
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Click &ldquo;New Course&rdquo; above to create your first course and start uploading lessons.
            </p>
            <AddCourse setCourses={setCourses} />
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Course"
        message={
          <>
            Permanently delete <strong className="text-slate-900 dark:text-white">{deleteTarget?.title}</strong>?
            This will remove all sections, videos, comments, and Cloudinary media.
          </>
        }
        confirmLabel="Delete Course"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
