import React, { useCallback, useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { api } from '../services/apiClient.ts';
import type {
  AdminStatsResponse,
  EditionMeta,
  ErrorLogRecord,
  PublicUser,
  ReciterInfo,
} from '../../shared/types.ts';

export const AdminDashboardPage: React.FC = () => {
  const { user, setSession, setAuthModalOpen } = useApp();
  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [passcodeConfigured, setPasscodeConfigured] = useState(true);
  const [adminLoadError, setAdminLoadError] = useState<string | null>(null);

  // First-run admin claim form
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);

  // Admin data
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [translations, setTranslations] = useState<EditionMeta[]>([]);
  const [tafsirs, setTafsirs] = useState<EditionMeta[]>([]);
  const [reciters, setReciters] = useState<ReciterInfo[]>([]);
  const [errors, setErrors] = useState<ErrorLogRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'content' | 'errors'>('overview');

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== 'ADMIN') return;
    setAdminLoadError(null);
    try {
      const [sRes, uRes, trRes, tfRes, recRes, errRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminUsers(),
        api.getAdminTranslations(),
        api.getAdminTafsir(),
        api.getAdminReciters(),
        api.getAdminErrors(),
      ]);
      setStats(sRes.stats);
      setUsers(uRes.users);
      setTranslations(trRes.editions);
      setTafsirs(tfRes.editions);
      setReciters(recRes.reciters);
      setErrors(errRes.errors);
    } catch (err) {
      setAdminLoadError(err instanceof Error ? err.message : 'Failed to load admin console');
    }
  }, [user]);

  useEffect(() => {
    api
      .getAdminStatus()
      .then((res) => {
        setAdminClaimed(res.adminClaimed);
        setPasscodeConfigured(res.passcodeConfigured ?? res.passcodeRequired);
      })
      .catch(() => setAdminClaimed(true));
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setClaimError(null);
    try {
      const res = await api.claimAdmin({
        name: claimName,
        email: claimEmail,
        password: claimPassword,
        passcode: claimPasscode,
      });
      setAdminClaimed(true);
      setSession(res.user, res.token);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : 'Unable to claim admin access');
    }
  };

  if (adminClaimed === false) {
    return (
      <div className="max-w-lg mx-auto py-8 pb-24">
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-5">
          <div className="flex items-center gap-2 text-[#064E3B] dark:text-[#10B981]">
            <Shield className="w-5 h-5" />
            <h1 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Initial Administrator Setup
            </h1>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            No administrator account has been configured yet. Claim the first administrator seat to manage users, translations, Tafsir editions, reciters, and server logs. This setup locks permanently once completed.
          </p>

          {!passcodeConfigured && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-900 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              Server configuration notice: Set ADMIN_PASSCODE (minimum 12 characters) in environment variables before claiming the administrator account.
            </div>
          )}

          {claimError && (
            <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-300">
              {claimError}
            </div>
          )}

          <form onSubmit={(e) => void handleClaimAdmin(e)} className="space-y-4">
            <label className="block text-xs font-medium">
              Administrator Name
              <input
                type="text"
                required
                minLength={2}
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Administrator Email
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Password (minimum 8 characters)
              <input
                type="password"
                required
                minLength={8}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Server Setup Passcode (minimum 12 characters)
              <input
                type="password"
                required
                value={claimPasscode}
                onChange={(e) => setClaimPasscode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#064E3B] py-2.5 text-sm font-medium text-white hover:bg-[#065F46]"
            >
              Claim Administrator Account
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-4">
        <Shield className="w-8 h-8 mx-auto text-[#064E3B] dark:text-[#10B981]" />
        <h1 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
          Administrator Access Required
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-300">
          {user
            ? 'Your account holds standard user permissions. Only verified administrators may access this console.'
            : 'Please sign in with an administrator account to continue.'}
        </p>
        {!user && (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-lg bg-[#064E3B] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#065F46]"
          >
            Sign In
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Admin Console
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            Role-restricted management for users, translations, Tafsir, reciters, and server error logs.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#08130E]">
          {(['overview', 'users', 'content', 'errors'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize ${
                activeTab === tab
                  ? 'bg-white dark:bg-[#132B22] text-[#064E3B] dark:text-[#F3F0E6]'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {adminLoadError && (
        <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-800 dark:text-red-300">
          {adminLoadError}
        </div>
      )}

      {activeTab === 'overview' && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total Users', stats.totalUsers],
            ['Active Users', stats.activeUsers],
            ['Synced Bookmarks', stats.totalBookmarks],
            ['Reading Logs', stats.totalReadingLogs],
            ['Active Translations', stats.activeTranslations],
            ['Active Tafsir Sources', stats.activeTafsirSources],
            ['Active Reciters', stats.activeReciters],
            ['Recent Errors', stats.recentErrorCount],
          ].map(([label, val]) => (
            <div
              key={String(label)}
              className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5"
            >
              <p className="text-xs text-stone-500 dark:text-stone-400">{label}</p>
              <p className="mt-1 text-2xl font-mono-tabular font-bold text-[#141B18] dark:text-[#F3F0E6]">
                {val}
              </p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'users' && (
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E0D5] dark:border-[#1A3329] text-left text-xs text-stone-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4 font-medium">{u.name}</td>
                  <td className="py-3 pr-4 text-stone-600 dark:text-stone-300">{u.email}</td>
                  <td className="py-3 pr-4 font-mono-tabular text-xs">{u.role}</td>
                  <td className="py-3 pr-4 text-xs">{u.isActive ? 'Active' : 'Suspended'}</td>
                  <td className="py-3 text-right space-x-3">
                    {u.id !== user.id && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void api
                              .updateAdminUser(u.id, { role: u.role === 'ADMIN' ? 'USER' : 'ADMIN' })
                              .then(loadAdminData)
                          }
                          className="text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:underline"
                        >
                          {u.role === 'ADMIN' ? 'Demote' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void api.updateAdminUser(u.id, { isActive: !u.isActive }).then(loadAdminData)
                          }
                          className="text-xs font-medium text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          {u.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'content' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Translation Editions</h2>
            <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
              {translations.map((ed) => (
                <div key={ed.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">
                      {ed.name} ({ed.languageName})
                    </p>
                    <p className="text-xs text-stone-500">{ed.source}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void api.toggleAdminTranslation(ed.id, !ed.isActive).then(loadAdminData)
                    }
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      ed.isActive ? 'bg-[#064E3B] text-white' : 'border border-[#D6CEBE]'
                    }`}
                  >
                    {ed.isActive ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Tafsir Sources</h2>
            <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
              {tafsirs.map((ed) => (
                <div key={ed.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">
                      {ed.name} · {ed.author}
                    </p>
                    <p className="text-xs text-stone-500">{ed.source}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void api.toggleAdminTafsir(ed.id, !ed.isActive).then(loadAdminData)}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      ed.isActive ? 'bg-[#064E3B] text-white' : 'border border-[#D6CEBE]'
                    }`}
                  >
                    {ed.isActive ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Reciters &amp; Audio Sources</h2>
            <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
              {reciters.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">
                      {r.name} ({r.bitrate} kbps)
                    </p>
                    <p className="text-xs text-stone-500 font-mono-tabular">{r.audioBaseUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void api.toggleAdminReciter(r.id, !r.isActive).then(loadAdminData)}
                    className={`px-3 py-1 rounded-md text-xs font-medium ${
                      r.isActive ? 'bg-[#064E3B] text-white' : 'border border-[#D6CEBE]'
                    }`}
                  >
                    {r.isActive ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'errors' && (
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
          <h2 className="font-display text-xl font-bold">Sanitized Server Error Logs</h2>
          {errors.length === 0 ? (
            <p className="text-sm text-stone-500">No server errors recorded.</p>
          ) : (
            <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329] text-xs font-mono-tabular">
              {errors.map((err) => (
                <div key={err.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {err.status} · {err.method} {err.path} — {err.message}
                  </span>
                  <span className="text-stone-500">{new Date(err.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
