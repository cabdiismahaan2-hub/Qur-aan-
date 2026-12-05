import React, { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { api, setAuthToken } from '../services/apiClient.ts';

export const SettingsProfilePage: React.FC = () => {
  const {
    user,
    setAuthModalOpen,
    logout,
    theme,
    toggleTheme,
    preferences,
    updatePreferences,
    translationEditions,
    tafsirEditions,
    reciters,
  } = useApp();

  const [nameInput, setNameInput] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setError(null);
    try {
      await api.updateProfile(nameInput);
      setStatus('Profile name updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setError(null);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      if (res.token) {
        setAuthToken(res.token);
      }
      setStatus(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change password');
    }
  };

  return (
    <div className="space-y-8 pb-24 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Settings &amp; Account Profile
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            Customize typography, translations, reminders, and manage your account security.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-900 px-4 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
          >
            Sign In / Register
          </button>
        )}
      </div>

      {status && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-900 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          {status}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-900 px-4 py-2.5 text-xs text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Display & Reading Preferences */}
      <section className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-6">
        <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
          Reading &amp; Display Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="flex items-center justify-between rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-4">
            <div>
              <p className="text-sm font-medium">Theme Appearance</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Currently {theme === 'dark' ? 'Dark Sanctuary' : 'Light Parchment'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-xs font-medium text-white"
            >
              Switch to {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-4">
            <div>
              <p className="text-sm font-medium">Show Translations</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Display translations below each Ayah
              </p>
            </div>
            <button
              type="button"
              onClick={() => void updatePreferences({ showTranslation: !preferences.showTranslation })}
              className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] px-3 py-1.5 text-xs font-medium"
            >
              {preferences.showTranslation ? 'Visible' : 'Arabic Only'}
            </button>
          </div>

          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
            Arabic Font Size ({preferences.arabicFontSize}px)
            <input
              type="range"
              min={20}
              max={52}
              value={preferences.arabicFontSize}
              onChange={(e) => void updatePreferences({ arabicFontSize: Number(e.target.value) })}
              className="mt-2 w-full accent-[#064E3B]"
            />
          </label>

          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
            Translation Font Size ({preferences.translationFontSize}px)
            <input
              type="range"
              min={12}
              max={24}
              value={preferences.translationFontSize}
              onChange={(e) => void updatePreferences({ translationFontSize: Number(e.target.value) })}
              className="mt-2 w-full accent-[#064E3B]"
            />
          </label>

          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
            Default Tafsir Edition
            <select
              value={preferences.selectedTafsir}
              onChange={(e) => void updatePreferences({ selectedTafsir: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
            >
              {tafsirEditions.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.author})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
            Default Audio Reciter
            <select
              value={preferences.selectedReciter}
              onChange={(e) => void updatePreferences({ selectedReciter: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
            >
              {reciters.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
            Daily Reminder Time
            <input
              type="time"
              value={preferences.dailyReminderTime}
              onChange={(e) => void updatePreferences({ dailyReminderTime: e.target.value })}
              className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs font-mono-tabular"
            />
          </label>

          <div className="flex items-center justify-between rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-4">
            <div>
              <p className="text-sm font-medium">Active Translations</p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {translationEditions
                  .filter((e) => preferences.selectedTranslations.includes(e.id))
                  .map((e) => e.languageName)
                  .join(', ')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Account Profile & Password */}
      {user && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Profile Details
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Email: {user.email} · Role: {user.role}
            </p>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Display Name
              <input
                type="text"
                required
                minLength={2}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
            >
              Save Profile
            </button>
          </form>

          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Change Password
            </h2>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Current Password
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              New Password
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
            >
              Update Password
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
