import { useState, useEffect } from 'react';
import { useRecoilValue, useRecoilState } from 'recoil';
import { User, Mail, Shield, Settings2, Lock, Bell, Moon, BookOpen, HardDrive, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { userState, darkModeState } from '../store/atoms';
import api from '../api';
import { formatBytes, getErrorMessage } from '../utils/format';

export default function Profile() {
  const userRole = useRecoilValue(userState);
  const [profileData, setProfileData] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [activeTab, setActiveTab] = useState('profile');

  const [darkMode, setDarkMode] = useRecoilState(darkModeState);
  const [emailNotif, setEmailNotif] = useState(true);
  const [pushNotif, setPushNotif] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const basePath =
    userRole === 'superadmin' ? '/superadmin' : userRole === 'admin' ? '/admin' : '/users';

  useEffect(() => {
    if (!userRole) {
      setLoadingProfile(false);
      return;
    }

    let cancelled = false;
    setLoadingProfile(true);
    api
      .get(`${basePath}/me`)
      .then((res) => {
        if (cancelled) return;
        const user = res.data.user;
        setProfileData(user);
        if (typeof user.emailNotif === 'boolean') setEmailNotif(user.emailNotif);
        if (typeof user.pushNotif === 'boolean') setPushNotif(user.pushNotif);
      })
      .catch((err) => {
        if (!cancelled) toast.error(getErrorMessage(err, 'Failed to load profile.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingProfile(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userRole, basePath]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Please fill in all password fields.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await api.put(`${basePath}/me/password`, {
        currentPassword,
        newPassword,
      });
      if (res.data.accessToken) {
        localStorage.setItem('accessToken', res.data.accessToken);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      await api.put(`${basePath}/me/preferences`, { emailNotif, pushNotif });
      toast.success('Preferences saved.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save preferences.'));
    } finally {
      setSavingPrefs(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-slate-50 dark:bg-slate-950 gap-2 text-sm text-slate-500">
        <Loader2 size={18} className="animate-spin text-indigo-600" />
        Loading profile...
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm max-w-md w-full text-center">
          <div className="w-14 h-14 bg-rose-50 dark:bg-rose-950/30 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield size={26} />
          </div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Not signed in</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sign in to view your profile and manage account settings.
          </p>
        </div>
      </div>
    );
  }

  const badgeClass =
    profileData.role === 'SuperAdmin'
      ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
      : profileData.role === 'Creator'
      ? 'bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800/60'
      : 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60';

  const roleLabel =
    profileData.role === 'SuperAdmin'
      ? 'Super Administrator'
      : profileData.role === 'Creator'
      ? 'Content Creator'
      : 'Learner';

  return (
    <div className="min-h-screen pb-16 animate-fade-in text-left">
      <div className="bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800 py-10 px-5 sm:px-8 mb-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center sm:items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-3xl text-white font-bold shadow-lg shadow-indigo-600/20 border-4 border-white dark:border-slate-800 shrink-0">
            {profileData.username.charAt(0).toUpperCase()}
          </div>
          <div className="text-center sm:text-left">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 justify-center sm:justify-start">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {profileData.username}
              </h1>
              <span className={`w-fit mx-auto sm:mx-0 px-2.5 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                {profileData.role}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 flex items-center justify-center sm:justify-start gap-2">
              <Mail size={15} className="text-indigo-500" />
              {profileData.email}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-5 sm:px-8">
        <div className="inline-flex bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 mb-6 gap-1">
          {[
            { id: 'profile', label: 'Profile', icon: User },
            { id: 'settings', label: 'Preferences', icon: Settings2 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-7 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-7 shadow-sm">
            {activeTab === 'profile' ? (
              <div className="space-y-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Account Overview</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Username
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {profileData.username}
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Role
                    </span>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {roleLabel}
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 sm:col-span-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                      Sign-In Method
                    </span>
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {profileData.isGoogleLinked && profileData.hasPassword
                        ? 'Google & Password'
                        : profileData.isGoogleLinked
                        ? 'Google Sign-In'
                        : 'Email & Password'}
                    </span>
                  </div>
                </div>

                {profileData.role !== 'SuperAdmin' && (
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-indigo-50/70 dark:bg-indigo-950/30 p-4 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                          <BookOpen size={14} /> Enrolled
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Active courses</p>
                      </div>
                      <span className="text-3xl font-extrabold text-indigo-600 dark:text-indigo-400">
                        {profileData.enrolledCourses?.length || 0}
                      </span>
                    </div>

                    {profileData.role === 'Creator' && (
                      <div className="bg-violet-50/70 dark:bg-violet-950/30 p-4 rounded-2xl border border-violet-100 dark:border-violet-900/50 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                            <HardDrive size={14} /> Storage
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Videos used</p>
                        </div>
                        <span className="text-lg font-extrabold text-violet-600 dark:text-violet-400">
                          {formatBytes(profileData.storageUsed)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Preferences</h2>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[
                    {
                      icon: Moon,
                      title: 'Dark Mode',
                      desc: 'Use a darker color palette across Coursify.',
                      checked: darkMode,
                      onChange: setDarkMode,
                    },
                    {
                      icon: Mail,
                      title: 'Email Notifications',
                      desc: 'Receive course updates and announcements by email.',
                      checked: emailNotif,
                      onChange: setEmailNotif,
                    },
                    {
                      icon: Bell,
                      title: 'Push Notifications',
                      desc: 'Enable browser alerts for new lesson activity.',
                      checked: pushNotif,
                      onChange: setPushNotif,
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.title} className="py-4 flex items-center justify-between gap-4">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Icon size={16} className="text-indigo-500" />
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => item.onChange(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-indigo-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                        </label>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={savingPrefs}
                  onClick={handleSavePreferences}
                  className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {savingPrefs && <Loader2 size={15} className="animate-spin" />}
                  Save Preferences
                </button>
              </div>
            )}
          </div>

          <div className="md:col-span-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-1">
              <Lock size={16} className="text-indigo-500" /> Password &amp; Security
            </h3>

            {!profileData.hasPassword ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                Your account signs in with Google, so you don&apos;t have a password configured. If you ever want to add password login, use &ldquo;Forgot password?&rdquo; on the sign-in screen.
              </p>
            ) : (
              <>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Update your password to keep your account secure.
                </p>
                <form onSubmit={handlePasswordChange} className="space-y-3.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      autoComplete="new-password"
                      className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      className="w-full h-10 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white rounded-xl px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="w-full h-10 mt-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {savingPassword && <Loader2 size={15} className="animate-spin" />}
                    Update Password
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
