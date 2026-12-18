import { useState } from 'react';
import { Eye, EyeOff, Loader2, ArrowLeft, AlertCircle } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { toast } from 'sonner';
import api from '../api';
import { getErrorMessage } from '../utils/format';

export default function Login({ role, setRole, onAuthenticated, onGoogleNeedsUsername, onSwitchToSignup }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mismatchRole, setMismatchRole] = useState(null);
  const [pendingRetryToken, setPendingRetryToken] = useState(null);

  // Forgot password steps: 0 = login, 1 = request email, 2 = enter OTP + new password
  const [forgotStep, setForgotStep] = useState(0);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const basePath = role === 'admin' ? '/admin' : '/users';

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setError('');
    setMismatchRole(null);
    setPendingRetryToken(null);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please enter your username/email and password.');
      return;
    }

    setError('');
    setMismatchRole(null);
    setLoading(true);
    try {
      const res = await api.post(`${basePath}/login`, {
        username: identifier.trim(),
        password,
      });
      toast.success('Welcome back!');
      onAuthenticated(res.data.accessToken, res.data.role || role);
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed. Please check your credentials.'));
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
      setError(getErrorMessage(err, 'Google Sign-In failed.'));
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
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setError('');
    setMismatchRole(null);
    setLoading(true);
    try {
      await api.post(`${basePath}/forgot-password`, { email: forgotEmail.trim() });
      toast.success('Password reset code sent to your email.');
      setForgotStep(2);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to send reset code.'));
      setMismatchRole(err.response?.data?.existingRole || null);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!forgotOtp.trim() || newPassword.length < 6) {
      setError('Enter the 6-digit code and a password of at least 6 characters.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await api.post(`${basePath}/reset-password`, {
        email: forgotEmail.trim(),
        otp: forgotOtp.trim(),
        newPassword,
      });
      toast.success('Password updated! You can log in now.');
      setForgotStep(0);
      setForgotOtp('');
      setNewPassword('');
      setIdentifier(forgotEmail.trim());
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reset password.'));
    } finally {
      setLoading(false);
    }
  };

  const roleSwitcher = (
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
  );

  const errorBanner = error && (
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
            ? `Switch to ${mismatchRole === 'admin' ? 'Creator' : 'Learner'} & continue`
            : `Switch to ${mismatchRole === 'admin' ? 'Creator' : 'Learner'}`}
        </button>
      )}
    </div>
  );

  if (forgotStep === 1) {
    return (
      <div>
        <button
          type="button"
          onClick={() => { setForgotStep(0); setError(''); setMismatchRole(null); }}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4"
        >
          <ArrowLeft size={14} /> Back to login
        </button>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Reset password</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
          Enter the email linked to your {role === 'admin' ? 'Creator' : 'Learner'} account.
        </p>
        {roleSwitcher}
        {errorBanner}
        <form onSubmit={handleSendResetOtp} className="space-y-4">
          <input
            type="email"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="Email address"
            autoFocus
            className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? 'Sending...' : 'Send Reset Code'}
          </button>
        </form>
      </div>
    );
  }

  if (forgotStep === 2) {
    return (
      <div>
        <button
          type="button"
          onClick={() => { setForgotStep(1); setError(''); }}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 mb-4"
        >
          <ArrowLeft size={14} /> Change email
        </button>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Set new password</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-5">
          We sent a 6-digit code to <span className="font-medium text-slate-700 dark:text-slate-200">{forgotEmail}</span>.
        </p>
        {errorBanner}
        <form onSubmit={handleResetPassword} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={forgotOtp}
            onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit reset code"
            className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 chars)"
            className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading && <Loader2 size={16} className="animate-spin" />}
            {loading ? 'Updating...' : 'Reset Password'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-center text-slate-900 dark:text-white tracking-tight">
        Welcome back
      </h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-5">
        Sign in to your {role === 'admin' ? 'Creator' : 'Learner'} account
      </p>

      {roleSwitcher}
      {errorBanner}

      <form onSubmit={handleLogin} className="space-y-3.5">
        <input
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="Username or email"
          autoComplete="username"
          autoFocus
          className="w-full h-11 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 rounded-xl px-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-slate-900 dark:text-white"
        />

        <div className="relative">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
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

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => { setForgotStep(1); setForgotEmail(identifier.includes('@') ? identifier : ''); setError(''); setMismatchRole(null); }}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 disabled:opacity-60"
        >
          {loading && <Loader2 size={16} className="animate-spin" />}
          {loading ? 'Signing in...' : 'Sign in'}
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
          onError={() => toast.error('Google Sign-In failed')}
          text="continue_with"
        />
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-5">
        New to Coursify?{' '}
        <button
          type="button"
          onClick={onSwitchToSignup}
          className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Create an account
        </button>
      </p>
    </div>
  );
}
