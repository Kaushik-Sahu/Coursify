import { Link } from 'react-router-dom';
import { useRecoilValue, useSetRecoilState } from 'recoil';
import { ArrowRight, ShieldCheck, Video, MessageSquare, Layers } from 'lucide-react';
import { userState, authModalState } from '../store/atoms';

const HIGHLIGHTS = [
  {
    icon: Video,
    title: 'Signed Video Streaming',
    description:
      'Course videos upload directly to Cloudinary as authenticated assets and stream through 2-hour signed URLs.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Auth',
    description:
      'Separate Learner, Creator, and SuperAdmin workflows with Google OAuth, OTP verification, and rotating refresh tokens.',
  },
  {
    icon: Layers,
    title: 'Structured Course Builder',
    description:
      'Organize content into ordered sections and lessons, toggle draft or live visibility, and track storage usage.',
  },
  {
    icon: MessageSquare,
    title: 'Q&A & Moderation',
    description:
      'Lesson discussions pin the instructor’s first reply, while learners can flag issues straight to the SuperAdmin console.',
  },
];

export function Home() {
  const user = useRecoilValue(userState);
  const setAuthModal = useSetRecoilState(authModalState);

  const primaryAction =
    user === 'superadmin'
      ? { label: 'Open Admin Console', to: '/superadmin/dashboard' }
      : user === 'admin'
      ? { label: 'Open Creator Hub', to: '/admin/your-courses' }
      : user === 'user'
      ? { label: 'Go to My Learning', to: '/purchased' }
      : { label: 'Explore Courses', to: '/courses' };

  return (
    <div className="min-h-[calc(100vh-4rem)] animate-fade-in">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80 bg-white dark:bg-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.14),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(99,102,241,0.22),_transparent_55%)] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-14 lg:py-20 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-800/70 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                Full-stack course platform
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-slate-900 dark:text-white">
                Learn new skills, or{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">
                  publish your own courses
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Coursify connects learners and independent creators with structured video lessons,
                protected cloud playback, and built-in moderation.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  to={primaryAction.to}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-md shadow-indigo-600/20 transition"
                >
                  {primaryAction.label}
                  <ArrowRight size={16} />
                </Link>

                {!user ? (
                  <button
                    type="button"
                    onClick={() => setAuthModal({ mode: 'signup', role: 'admin' })}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-sm font-semibold transition"
                  >
                    Teach on Coursify
                  </button>
                ) : (
                  <Link
                    to="/courses"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-sm font-semibold transition"
                  >
                    Browse Catalog
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200/80 dark:border-slate-800 max-w-md">
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">3</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Role Portals</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">2h</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Signed URLs</div>
                </div>
                <div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">OTP</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Email Verified</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-2.5 shadow-xl shadow-slate-900/5 dark:shadow-black/30">
                <img
                  src="/hero_dashboard.png"
                  alt="Coursify platform preview"
                  className="rounded-2xl w-full h-auto object-cover border border-slate-200/60 dark:border-slate-800"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Highlights */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-14">
        <div className="max-w-2xl mb-10 text-left">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Built end to end for real course delivery
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
            Every layer from authentication and direct media uploads to playback security and moderation works together.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-left hover:shadow-md transition"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default Home;
