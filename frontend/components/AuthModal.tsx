import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { api } from '../services/apiClient.ts';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [issuedDevToken, setIssuedDevToken] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tokenParam = params.get('resetToken');
      if (tokenParam) {
        setResetToken(tokenParam);
        setMode('reset');
        setAuthModalOpen(true);
        params.delete('resetToken');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // Ignore SSR/non-browser environments
    }
  }, [setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else if (mode === 'register') {
        await register(email, name, password);
      } else if (!resetToken) {
        const res = await api.requestPasswordReset(email);
        setStatusMsg(res.message);
        if (res.resetToken) {
          setIssuedDevToken(res.resetToken);
          setResetToken(res.resetToken);
        }
      } else {
        const res = await api.confirmPasswordReset(resetToken, password);
        setStatusMsg(res.message);
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0C1B15] border border-[#E5E0D5] dark:border-[#1A3329] p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
          </h2>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close modal"
            className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-[#132B22]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#08130E]">
          {(['login', 'register', 'reset'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setMode(tab);
                setError(null);
                setStatusMsg(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                mode === tab
                  ? 'bg-white dark:bg-[#132B22] text-[#064E3B] dark:text-[#F3F0E6]'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {tab === 'login' ? 'Sign In' : tab === 'register' ? 'Register' : 'Reset'}
            </button>
          ))}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
              {error}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
              {statusMsg}
              {issuedDevToken && (
                <p className="mt-1 font-mono-tabular break-all">Reset Token: {issuedDevToken}</p>
              )}
            </div>
          )}

          {mode === 'register' && (
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Full Name
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Abdullahi Hassan"
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#07110D] px-3 py-2 text-sm text-[#141B18] dark:text-[#F3F0E6]"
              />
            </label>
          )}

          {mode !== 'reset' || !resetToken ? (
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Email Address
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#07110D] px-3 py-2 text-sm text-[#141B18] dark:text-[#F3F0E6]"
              />
            </label>
          ) : null}

          {mode === 'reset' && (
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Reset Token (leave blank first to request one)
              <input
                type="text"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                placeholder="Paste reset token"
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#07110D] px-3 py-2 text-sm font-mono-tabular text-[#141B18] dark:text-[#F3F0E6]"
              />
            </label>
          )}

          {(mode !== 'reset' || Boolean(resetToken)) && (
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              {mode === 'reset' ? 'New Password' : 'Password'}
              <input
                type="password"
                required
                minLength={mode === 'login' ? 1 : 8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#07110D] px-3 py-2 text-sm text-[#141B18] dark:text-[#F3F0E6]"
              />
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#064E3B] py-2.5 text-sm font-medium text-white hover:bg-[#065F46] transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : resetToken
                    ? 'Confirm New Password'
                    : 'Request Reset Token'}
          </button>
        </form>
      </div>
    </div>
  );
};
