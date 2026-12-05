import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Bookmark, BookOpen, Compass, Play, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { api } from '../services/apiClient.ts';
import type { AyahItem, PrayerTimesResponse, SurahSummary } from '../../shared/types.ts';

export const DashboardPage: React.FC = () => {
  const {
    surahs,
    openReader,
    setView,
    lastRead,
    readingGoal,
    logAyahsRead,
    bookmarks,
    recentAudio,
    preferences,
    user,
  } = useApp();
  const { playSurah } = useAudio();

  const [daily, setDaily] = useState<{ date: string; surah: SurahSummary; ayah: AyahItem } | null>(null);
  const [prayer, setPrayer] = useState<PrayerTimesResponse | null>(null);
  const [surahQuery, setSurahQuery] = useState('');
  const [revelationFilter, setRevelationFilter] = useState<'ALL' | 'Meccan' | 'Medinan'>('ALL');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    api.getDailyAyah().then(setDaily).catch(() => undefined);
    api
      .getPrayerTimes({
        lat: 21.4225,
        lng: 39.8262,
        city: 'Mecca',
        country: 'Saudi Arabia',
        method: 'UmmAlQura',
        madhab: 'Shafi',
      })
      .then(setPrayer)
      .catch(() => undefined);
  }, []);

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    return surahs.filter((s) => {
      if (revelationFilter !== 'ALL' && s.revelationType !== revelationFilter) return false;
      if (!q) return true;
      return (
        s.englishName.toLowerCase().includes(q) ||
        s.englishMeaning.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q
      );
    });
  }, [surahs, surahQuery, revelationFilter]);

  const goalPct = Math.min(
    100,
    Math.round((readingGoal.ayahsReadToday / Math.max(1, readingGoal.dailyAyahTarget)) * 100),
  );
  const quranPct = lastRead ? Math.min(100, Math.round((lastRead.globalAyahId / 6236) * 100)) : 0;

  return (
    <div className="space-y-8 pb-24">
      {/* Ramadan Mode Banner when enabled */}
      {preferences.ramadanMode && (
        <div className="rounded-xl border border-[#D97706]/40 bg-[#B45309]/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#92400E] dark:text-[#FCD34D]">
              Ramadan Mode Active · Daily Khatmah Companion
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
              Aim for 1 Juz (approx. 20 pages) daily to complete the Holy Quran in 30 days.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openReader({ mode: 'juz', value: lastRead?.juz || 1 })}
            className="px-3.5 py-2 rounded-lg bg-[#B45309] text-white text-xs font-medium hover:bg-[#92400E] transition-colors whitespace-nowrap shrink-0"
          >
            Read Juz {lastRead?.juz || 1}
          </button>
        </div>
      )}

      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-[#062E22] min-h-[300px] flex flex-col justify-between p-6 sm:p-8">
          {!heroImgFailed && (
            <img
              src="/src/assets/images/quran_sanctuary_hero_1796471727167.jpg"
              alt="Peaceful Islamic sanctuary with wooden Quran stand"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#041A13]/95 via-[#041A13]/70 to-[#041A13]/45" />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <p className="text-xs font-medium tracking-wider uppercase text-[#FCD34D]">
              {prayer?.hijri.formatted || 'Holy Quran Sanctuary'}
            </p>
            {user && (
              <span className="text-xs text-stone-200">As-salamu alaykum, {user.name}</span>
            )}
          </div>

          <div className="relative z-10 space-y-4 mt-8">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white max-w-2xl leading-tight">
              Read, listen, and reflect on the Noble Quran
            </h1>
            <p className="text-sm text-stone-200 max-w-xl leading-relaxed">
              Verified Uthmani Arabic script across all 114 Surahs and 30 Juz, paired with Somali and English translations, Tafsir, and trusted recitations.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  openReader({
                    mode: 'surah',
                    value: lastRead?.surahNumber || 1,
                    highlightAyah: lastRead?.ayahNumber,
                  })
                }
                className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4" />
                {lastRead
                  ? `Continue ${lastRead.surahEnglishName} (${lastRead.surahNumber}:${lastRead.ayahNumber})`
                  : 'Start Reading Al-Fatihah'}
              </button>
              <button
                type="button"
                onClick={() => void playSurah(lastRead?.surahNumber || 1, lastRead?.ayahNumber || 1)}
                className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4" />
                Listen Now
              </button>
            </div>
          </div>
        </div>

        {/* Daily Quran Verse Card */}
        <div className="lg:col-span-5 rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-[#064E3B] dark:text-[#10B981]">Daily Quran Verse</span>
              {daily && (
                <span>
                  {daily.surah.englishName} · {daily.surah.number}:{daily.ayah.numberInSurah}
                </span>
              )}
            </div>

            {daily ? (
              <>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-2xl sm:text-[26px] text-[#141B18] dark:text-[#F3F0E6] text-right pt-2"
                >
                  {daily.ayah.textUthmani}
                </p>
                <div className="space-y-2 pt-2 border-t border-[#E5E0D5] dark:border-[#1A3329]">
                  {daily.ayah.translations?.['en.sahih'] && (
                    <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                      {daily.ayah.translations['en.sahih']}
                    </p>
                  )}
                  {daily.ayah.translations?.['so.abduh'] && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                      Somali: {daily.ayah.translations['so.abduh']}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-sm text-stone-500 dark:text-stone-400">
                Loading daily verse...
              </div>
            )}
          </div>

          {daily && (
            <div className="pt-4 mt-4 border-t border-[#E5E0D5] dark:border-[#1A3329] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  openReader({
                    mode: 'surah',
                    value: daily.surah.number,
                    highlightAyah: daily.ayah.numberInSurah,
                  })
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline whitespace-nowrap"
              >
                Open in Reader
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void playSurah(daily.surah.number, daily.ayah.numberInSurah)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-[#064E3B] dark:hover:text-[#10B981] whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Play Ayah
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Full-width 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">Last Read Surah</p>
          <p className="mt-1 text-lg font-semibold text-[#141B18] dark:text-[#F3F0E6]">
            {lastRead ? `${lastRead.surahEnglishName} (${lastRead.surahNumber}:${lastRead.ayahNumber})` : 'Al-Fatihah (1:1)'}
          </p>
          <p className="mt-1 text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
            Page {lastRead?.page || 1} · Juz {lastRead?.juz || 1}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5">
          <p className="text-xs text-stone-500 dark:text-stone-400">Quran Reading Progress</p>
          <p className="mt-1 text-lg font-semibold font-mono-tabular text-[#141B18] dark:text-[#F3F0E6]">
            {quranPct}% · {lastRead?.globalAyahId || 0} / 6,236 Ayahs
          </p>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-stone-200 dark:bg-[#163026] overflow-hidden">
            <div
              className="h-full bg-[#064E3B] dark:bg-[#10B981]"
              style={{ width: `${Math.max(2, quranPct)}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-stone-500 dark:text-stone-400">Daily Reading Goal</p>
            <button
              type="button"
              onClick={() => void logAyahsRead(5)}
              className="text-xs font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline whitespace-nowrap"
            >
              +5 Ayahs
            </button>
          </div>
          <p className="mt-1 text-lg font-semibold font-mono-tabular text-[#141B18] dark:text-[#F3F0E6]">
            {readingGoal.ayahsReadToday} / {readingGoal.dailyAyahTarget} Ayahs ({goalPct}%)
          </p>
          <p className="mt-1 text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
            Streak: {readingGoal.streakDays} days
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-stone-500 dark:text-stone-400">Next Prayer</p>
            <button
              type="button"
              onClick={() => setView('prayer')}
              className="text-xs font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline whitespace-nowrap"
            >
              Full Times
            </button>
          </div>
          <p className="mt-1 text-lg font-semibold font-mono-tabular text-[#141B18] dark:text-[#F3F0E6]">
            {prayer?.nextPrayer ? `${prayer.nextPrayer.name} · ${prayer.nextPrayer.time}` : 'Fajr · Tomorrow'}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 truncate">
            {prayer ? `${prayer.location.city} · Qibla ${prayer.qiblaDirectionDegrees}°` : 'Calculating...'}
          </p>
        </div>
      </section>

      {/* Main Content Split: 114 Surahs + Sidebar Activity */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Surah Directory */}
        <div className="xl:col-span-8 rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
                The 114 Surahs
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Select any Surah to open Uthmani reader or start audio recitation
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#08130E]">
                {(['ALL', 'Meccan', 'Medinan'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setRevelationFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      revelationFilter === tab
                        ? 'bg-white dark:bg-[#132B22] text-[#064E3B] dark:text-[#F3F0E6]'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={surahQuery}
              onChange={(e) => setSurahQuery(e.target.value)}
              placeholder="Filter Surahs by name, meaning, or number (1–114)..."
              className="w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] pl-9 pr-3 py-2 text-sm text-[#141B18] dark:text-[#F3F0E6]"
            />
          </div>

          {surahs.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">Loading 114 Surahs...</div>
          ) : filteredSurahs.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              No Surahs match "{surahQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredSurahs.map((s) => (
                <div
                  key={s.number}
                  className="group rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-3.5 hover:border-[#064E3B] dark:hover:border-[#10B981] transition-colors flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openReader({ mode: 'surah', value: s.number })}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded-lg bg-[#F3EFE6] dark:bg-[#12271E] text-xs font-mono-tabular font-semibold text-[#064E3B] dark:text-[#6EE7B7] flex items-center justify-center shrink-0">
                        {s.number}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6] truncate">
                          {s.englishName}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {s.englishMeaning} · {s.revelationType} · {s.ayahCount} Ayahs
                        </p>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span dir="rtl" lang="ar" className="font-arabic text-lg text-[#064E3B] dark:text-[#FCD34D]">
                      {s.name.replace('سُورَةُ ', '')}
                    </span>
                    <button
                      type="button"
                      onClick={() => void playSurah(s.number, 1)}
                      aria-label={`Play ${s.englishName}`}
                      className="p-2 rounded-lg text-stone-500 hover:text-[#064E3B] dark:hover:text-[#10B981] hover:bg-stone-100 dark:hover:bg-[#132B22] transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Prayer Times, Recently Played, Bookmarks */}
        <div className="xl:col-span-4 space-y-6">
          {/* Prayer Times Card */}
          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
                Prayer Times
              </h3>
              <button
                type="button"
                onClick={() => setView('prayer')}
                className="text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:underline inline-flex items-center gap-1"
              >
                <Compass className="w-3.5 h-3.5" />
                Qibla &amp; Settings
              </button>
            </div>
            {prayer ? (
              <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329] text-sm">
                {[
                  ['Fajr', prayer.times.fajr],
                  ['Dhuhr', prayer.times.dhuhr],
                  ['Asr', prayer.times.asr],
                  ['Maghrib', prayer.times.maghrib],
                  ['Isha', prayer.times.isha],
                ].map(([label, time]) => (
                  <div key={label} className="py-2 flex items-center justify-between">
                    <span className="text-stone-600 dark:text-stone-300">{label}</span>
                    <span className="font-mono-tabular font-medium text-[#141B18] dark:text-[#F3F0E6]">
                      {time}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500">Loading prayer schedule...</p>
            )}
          </div>

          {/* Recently Played Recitations */}
          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
                Recently Played
              </h3>
              <button
                type="button"
                onClick={() => setView('audio')}
                className="text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:underline"
              >
                Reciters
              </button>
            </div>
            {recentAudio.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Play any Surah or Ayah to track your recent recitations here.
              </p>
            ) : (
              <div className="space-y-2">
                {recentAudio.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void playSurah(item.surahNumber, item.ayahNumber, item.reciterId)}
                    className="w-full text-left rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-3 hover:border-[#064E3B] transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141B18] dark:text-[#F3F0E6] truncate">
                        {item.surahEnglishName} · Ayah {item.ayahNumber}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {item.reciterName}
                      </p>
                    </div>
                    <Play className="w-3.5 h-3.5 text-[#064E3B] dark:text-[#10B981] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bookmarks Preview */}
          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
                Bookmarks
              </h3>
              <button
                type="button"
                onClick={() => setView('bookmarks')}
                className="text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:underline"
              >
                View All ({bookmarks.length})
              </button>
            </div>
            {bookmarks.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Save any Ayah while reading to keep it synced to your account.
              </p>
            ) : (
              <div className="space-y-2">
                {bookmarks.slice(0, 4).map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() =>
                      openReader({
                        mode: 'surah',
                        value: bm.surahNumber,
                        highlightAyah: bm.numberInSurah,
                      })
                    }
                    className="w-full text-left rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] p-3 hover:border-[#064E3B] transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141B18] dark:text-[#F3F0E6] truncate">
                        {bm.surahEnglishName} ({bm.surahNumber}:{bm.numberInSurah})
                      </p>
                      {bm.note && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                          {bm.note}
                        </p>
                      )}
                    </div>
                    <Bookmark className="w-3.5 h-3.5 text-[#B45309] dark:text-[#F59E0B] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
