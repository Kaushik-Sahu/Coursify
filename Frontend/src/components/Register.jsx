import { useState, useEffect } from 'react';
import { Check, X, Loader2, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { toast } from 'sonner';
import api from '../api';
import { getErrorMessage } from '../utils/format';

export default function Register({
  role,
  setRole,
  onAuthenticated,
  onNeedsOtp,
  onGoogleNeedsUsername,
  onSwitchToLogin,
}) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [usernameAvailable, setUsernameAvailable] = useState(null);
  const [emailAvailable, setEmailAvailable] = useState(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mismatchRole, setMismatchRole] = useState(null);
  const [pendingRetryToken, setPendingRetryToken] = useState(null);

  useEffect(() => {
    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setUsernameAvailable(null);
      setCheckingUsername(false);
      return;
    }

    let cancelled = false;
    setCheckingUsername(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.post('/users/check-username', { username: trimmed });
        if (!cancelled) setUsernameAvailable(res.data.available);
      } catch {
        if (!cancelled) setUsernameAvailable(null);
      } finally {
        if (!cancelled) setCheckingUsername(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [username]);

  useEffect(() => {
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailAvailable(null);
      setCheckingEmail(false);
      return;
    }

    let cancelled = false;
    setCheckingEmail(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.post('/users/check-email', { email: trimmed });
        if (!cancelled) setEmailAvailable(res.data.available);
      } catch {
        if (!cancelled) setEmailAvailable(null);
      } finally {
        if (!cancelled) setCheckingEmail(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email]);

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setError('');
    setMismatchRole(null);
    setPendingRetryToken(null);
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError('');
    setMismatchRole(null);
    setLoading(true);
    try {
      const basePath = role === 'admin' ? '/admin' : '/users';
      await api.post(`${basePath}/signup`, {
        username: cleanUsername,
        email: cleanEmail,
        password,
      });
      toast.success('Verification code sent to your email.');
      onNeedsOtp(cleanEmail, role);
    } catch (err) {
      setError(getErrorMessage(err, 'Signup failed. Please try again.'));
      setMismatchRole(err.response?.data?.existingRole || null);
      setPendingRetryToken(null);
    } finally {
      setLoading(false);
    }
  };

  const submitGoogle = async (credential, targetRole) => {
    setError('');
    setMismatchRole(null);
    setLoading(true);
    try {
      const res = await api.post('/auth/google', {
        token: credential,
        role: targetRole,
      });
      if (res.status === 202 && res.data.requiresUsername) {
        onGoogleNeedsUsername(credential, targetRole);
        return;
      }
      toast.success('Signed in with Google');
      onAuthenticated(res.data.accessToken, res.data.role || targetRole);
    } catch (err) {
      const existingRole = err.response?.data?.existingRole || null;
      setError(getErrorMessage(err, 'Google signup failed.'));
      setMismatchRole(existingRole);
      setPendingRetryToken(existingRole ? credential : null);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchFromMismatch = async () => {
    const target = mismatchRole;
    if (!target) return;
    setRole(target);
    setMismatchRole(null);
    setError('');

    if (pendingRetryToken) {
      const token = pendingRetryToken;
      setPendingRetryToken(null);
      await submitGoogle(token, target);
    } else {
      onSwitchToLogin(target);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white tracking-tight">
        Create account
      </h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-5">
        {role === 'admin' ? 'Start publishing courses as a Creator' : 'Join Coursify and start learning'}
      </p>

      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-xl mb-5 border border-slate-200/70 dark:border-slate-800">
        {[
          { value: 'user', label: 'Learner' },
          { value: 'admin', label: 'Creator' },
        ].map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => handleRoleSwitch(opt.value)}
            className={`h-9 rounded-lg text-sm font-semibold transition-all ${
              role === opt.value
                ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 p-3 text-xs text-rose-700 dark:text-rose-300 flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {mismatchRole && (
            <button
              type="button"
              onClick={handleSwitchFromMismatch}
              className="self-start text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
            >
              {pendingRetryToken
                ? `Sign in as ${mismatchRole === 'admin' ? 'Creator' : 'Learner'} instead`
                : `Go to ${mismatchRole === 'admin' ? 'Creator' : 'Learner'} login`}
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSignup} className="space-y-3.5">
        <div>
          <div className="relative">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username (min 3 chars)"
              autoFocus
              className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {checkingUsername ? (
                <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />
              ) : username.trim().length >= 3 && usernameAvailable === true ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : username.trim().length >= 3 && usernameAvailable === false ? (
                <X className="h-4 w-4 text-rose-500" />
              ) : null}
            </div>
          </div>
          {username.trim().length >= 3 && usernameAvailable === false && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 ml-1">Username is already taken.</p>
          )}
        </div>

        <div>
          <div className="relative">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              {checkingEmail ? (
                <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />
              ) : emailAvailable === true ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : emailAvailable === false ? (
                <X className="h-4 w-4 text-rose-500" />
              ) : null}
            </div>
          </div>
          {emailAvailable === false && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 ml-1">
              This email is already registered. Try signing in instead.
            </p>
          )}
        </div>

        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            autoComplete="new-password"
            className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl pl-4 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <button
          type="submit"
          disabled={loading || usernameAvailable === false || emailAvailable === false || checkingUsername || checkingEmail}
          className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 disabled:opacity-50"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {loading ? 'Sending code...' : 'Create Account'}
        </button>
      </form>

      <div className="flex items-center gap-3 my-5">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">or</span>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="flex justify-center">
        <GoogleLogin
          onSuccess={(res) => submitGoogle(res.credential, role)}
          onError={() => toast.error('Google Signup failed')}
          text="signup_with"
        />
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-5">
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => onSwitchToLogin(role)}
          className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Sign in
        </button>
      </p>
    </div>
  );
}
