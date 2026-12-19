import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import { BookOpen, X } from 'lucide-react';
import { toast } from 'sonner';
import api from '../api';
import { Card } from '../ui/Card';
import CourseMessageModal from '../components/CourseMessageModal';
import { userState, authModalState } from '../store/atoms';
import { getErrorMessage, isSilentError, notifyError } from '../utils/format';

function CourseSkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-pulse"
        >
          <div className="aspect-video bg-slate-200 dark:bg-slate-800" />
          <div className="p-4 space-y-3">
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
            <div className="h-3 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
            <div className="grid grid-cols-2 gap-2 pt-3">
              <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl" />
              <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Courses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [purchasingId, setPurchasingId] = useState(null);
  const [messageCourse, setMessageCourse] = useState(null);

  const user = useRecoilValue(userState);
  const setAuthModal = useSetRecoilState(authModalState);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get('search') || '';
  const isSuperAdmin = user === 'superadmin';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .get('/users/courses', { params: { search: searchQuery || undefined } })
      .then((res) => {
        if (!cancelled) setCourses(res.data.courses || []);
      })
      .catch((err) => {
        if (!cancelled && !isSilentError(err)) setError(getErrorMessage(err, 'Failed to load courses.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchQuery, user]);

  const handlePurchase = async (courseId) => {
    if (!localStorage.getItem('accessToken')) {
      toast.info('Sign in to enroll in this course.');
      setAuthModal({ mode: 'login', role: 'user' });
      return;
    }

    setPurchasingId(courseId);
    try {
      await api.post(`/users/courses/${courseId}`);
      setCourses((prev) =>
        prev.map((c) => (c._id === courseId ? { ...c, isPurchased: true, isWishlisted: false } : c))
      );
      toast.success('Enrolled successfully! Ready to learn.');
    } catch (err) {
      notifyError(err, 'Failed to enroll in course.');
    } finally {
      setPurchasingId(null);
    }
  };

  const handleToggleWishlist = async (courseId) => {
    if (!localStorage.getItem('accessToken')) {
      toast.info('Sign in to save courses to your wishlist.');
      setAuthModal({ mode: 'login', role: 'user' });
      return;
    }

    try {
      const res = await api.post(`/users/wishlist/${courseId}`);
      setCourses((prev) =>
        prev.map((c) => (c._id === courseId ? { ...c, isWishlisted: res.data.wishlisted } : c))
      );
      toast.success(res.data.message);
    } catch (err) {
      notifyError(err, 'Failed to update wishlist.');
    }
  };

  return (
    <div className="min-h-screen pb-14 animate-fade-in">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-10 px-5 sm:px-8 mb-8">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {isSuperAdmin ? 'Course Catalog Oversight' : 'Explore Courses'}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            {isSuperAdmin
              ? 'Oversee published and draft courses, inspect lessons, and message creators or enrolled learners.'
              : 'Browse published courses from verified creators and start learning at your own pace.'}
          </p>
          {searchQuery && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold">
              <span>Results for &ldquo;{searchQuery}&rdquo;</span>
              <button
                type="button"
                onClick={() => navigate('/courses')}
                className="hover:text-indigo-900 dark:hover:text-white"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {loading ? (
          <CourseSkeletonGrid />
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
                badge={
                  isSuperAdmin
                    ? course.published
                      ? 'Live'
                      : 'Draft'
                    : course.isPurchased
                    ? 'Enrolled'
                    : undefined
                }
                creatorName={course.creator?.username}
                wishlisted={Boolean(course.isWishlisted)}
                onToggleWishlist={
                  !isSuperAdmin && !course.isPurchased
                    ? () => handleToggleWishlist(course._id)
                    : undefined
                }
                buttons={
                  isSuperAdmin
                    ? [
                        {
                          text: 'Message',
                          variant: 'secondary',
                          onClick: () => setMessageCourse(course),
                        },
                        {
                          text: 'Oversee',
                          variant: 'primary',
                          onClick: () => navigate(`/course/${course._id}`, { state: { course } }),
                        },
                      ]
                    : course.isPurchased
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
            <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mb-4">
              <BookOpen size={24} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
              {searchQuery ? 'No matching courses' : 'No courses published yet'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
              {searchQuery
                ? 'Try a different keyword or clear the search filter.'
                : 'Check back soon for new learning content.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => navigate('/courses')}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition"
              >
                Show all courses
              </button>
            )}
          </div>
        )}
      </div>

      <CourseMessageModal course={messageCourse} onClose={() => setMessageCourse(null)} />
    </div>
  );
}
