import React, { useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const BookmarksGoalsPage: React.FC = () => {
  const {
    user,
    setAuthModalOpen,
    bookmarks,
    removeBookmark,
    readingHistory,
    readingGoal,
    updateDailyTarget,
    logAyahsRead,
    openReader,
  } = useApp();

  const [targetInput, setTargetInput] = useState(String(readingGoal.dailyAyahTarget));
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(targetInput);
    if (!Number.isInteger(num) || num < 1 || num > 600) return;
    await updateDailyTarget(num);
    setSavedNotice('Daily goal target updated.');
    setTimeout(() => setSavedNotice(null), 2500);
  };

  return (
    <div className="space-y-8 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Bookmarks, Goals &amp; Reading History
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            Synchronize your saved verses, daily Ayah goals, and reading journey.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
          >
            Sign In to Sync Across Devices
          </button>
        )}
      </div>

      {/* Personal Reading Goal Section */}
      <section className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Personal Daily Goal
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Today: {readingGoal.ayahsReadToday} / {readingGoal.dailyAyahTarget} Ayahs · Current Streak: {readingGoal.streakDays} days · Total Logged: {readingGoal.totalAyahsRead} Ayahs
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void logAyahsRead(5)}
              className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] px-3 py-2 text-xs font-medium hover:bg-stone-100 dark:hover:bg-[#132B22]"
            >
              Log +5 Ayahs
            </button>
            <button
              type="button"
              onClick={() => void logAyahsRead(20)}
              className="rounded-lg bg-[#064E3B] px-3 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
            >
              Log +20 Ayahs
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveGoal(e)} className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-medium text-stone-700 dark:text-stone-300">
            Daily Ayah Target (1–600)
            <input
              type="number"
              min={1}
              max={600}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="mt-1 block w-40 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-sm font-mono-tabular"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-[#064E3B] px-4 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
          >
            Update Target
          </button>
          {savedNotice && <span className="text-xs text-emerald-700 dark:text-emerald-400">{savedNotice}</span>}
        </form>
      </section>

      {/* Bookmarks & Reading History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Saved Bookmarks ({bookmarks.length})
          </h2>

          {bookmarks.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              No bookmarks saved yet. Open any Surah in the Quran Reader to bookmark verses.
            </p>
          ) : (
            <div className="space-y-3">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openReader({
                          mode: 'surah',
                          value: bm.surahNumber,
                          highlightAyah: bm.numberInSurah,
                        })
                      }
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {bm.surahEnglishName} ({bm.surahNumber}:{bm.numberInSurah})
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeBookmark(bm.id)}
                      aria-label="Remove bookmark"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p dir="rtl" lang="ar" className="font-arabic text-xl text-right">
                    {bm.textUthmani}
                  </p>
                  {bm.note && (
                    <p className="text-xs text-stone-600 dark:text-stone-300">Note: {bm.note}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Reading History ({readingHistory.length})
          </h2>

          {readingHistory.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Click "Mark Read" on any Ayah in the reader to record your reading milestones.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
              {readingHistory.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        openReader({
                          mode: 'surah',
                          value: item.surahNumber,
                          highlightAyah: item.ayahNumber,
                        })
                      }
                      className="text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6] hover:text-[#064E3B] dark:hover:text-[#10B981]"
                    >
                      {item.surahEnglishName} ({item.surahNumber}:{item.ayahNumber})
                    </button>
                    <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                      Page {item.page} · Juz {item.juz} · {new Date(item.readAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openReader({
                        mode: 'surah',
                        value: item.surahNumber,
                        highlightAyah: item.ayahNumber,
                      })
                    }
                    className="text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:underline"
                  >
                    Open
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
