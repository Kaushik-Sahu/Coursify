import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { Card } from '../ui/Card';
import { getErrorMessage, isSilentError, notifyError } from '../utils/format';

export function Wishlist() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [purchasingId, setPurchasingId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    api
      .get('/users/wishlist')
      .then((res) => {
        if (!cancelled) setCourses(res.data.wishlist || []);
      })
      .catch((err) => {
        if (!cancelled && !isSilentError(err)) setError(getErrorMessage(err, 'Failed to load your wishlist.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRemove = async (courseId) => {
    try {
      await api.post(`/users/wishlist/${courseId}`);
      setCourses((prev) => prev.filter((c) => c._id !== courseId));
      toast.success('Removed from wishlist.');
    } catch (err) {
      notifyError(err, 'Failed to update wishlist.');
    }
  };

  const handlePurchase = async (courseId) => {
    setPurchasingId(courseId);
    try {
      await api.post(`/users/courses/${courseId}`);
      setCourses((prev) => prev.filter((c) => c._id !== courseId));
      toast.success('Enrolled! Added to My Learning.');
    } catch (err) {
      notifyError(err, 'Failed to enroll in course.');
    } finally {
      setPurchasingId(null);
    }
  };

  return (
    <div className="min-h-screen pb-14 animate-fade-in">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-10 px-5 sm:px-8 mb-8">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Wishlist
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            Courses you&apos;ve saved for later. Enroll anytime when you&apos;re ready.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-pulse"
              >
                <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
                <div className="p-4 space-y-3">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                  <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl mt-4" />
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
                badge={course.isPurchased ? 'Enrolled' : undefined}
                creatorName={course.creator?.username}
                wishlisted
                onToggleWishlist={() => handleRemove(course._id)}
                buttons={
                  course.isPurchased
                    ? [
                        {
                          text: 'Details',
                          variant: 'secondary',
                          onClick: () => navigate(`/course/${course._id}`, { state: { course, preview: true } }),
                        },
                        {
                          text: 'Start Learning',
                          variant: 'primary',
                          onClick: () => navigate(`/course/${course._id}`, { state: { course } }),
                        },
                      ]
                    : [
                        {
                          text: 'Details',
                          variant: 'secondary',
                          onClick: () => navigate(`/course/${course._id}`, { state: { course, preview: true } }),
                        },
                        {
                          text: purchasingId === course._id ? 'Enrolling...' : 'Enroll Now',
                          variant: 'primary',
                          disabled: purchasingId === course._id,
                          onClick: () => handlePurchase(course._id),
                        },
                      ]
                }
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 px-6 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 max-w-lg mx-auto text-center">
            <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/40 text-rose-500 rounded-2xl flex items-center justify-center mb-4">
              <Heart size={26} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              Your wishlist is empty
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Tap the heart icon on any course in the catalog to save it here.
            </p>
            <button
              type="button"
              onClick={() => navigate('/courses')}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm shadow-indigo-600/20 transition"
            >
              Explore Courses
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
