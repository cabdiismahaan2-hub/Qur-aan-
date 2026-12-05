import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  Play,
  Search,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { api } from '../services/apiClient.ts';
import type { AyahItem, SurahSummary } from '../../shared/types.ts';

function toArabicIndicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((c) => digits[Number(c)] ?? c)
    .join('');
}

export const QuranReaderPage: React.FC = () => {
  const {
    readerTarget,
    openReader,
    surahs,
    preferences,
    updatePreferences,
    translationEditions,
    tafsirEditions,
    bookmarks,
    toggleBookmark,
    recordReadPosition,
    logAyahsRead,
  } = useApp();
  const { playSurah, currentTrack, isPlaying } = useAudio();

  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [activeSurah, setActiveSurah] = useState<SurahSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAyahId, setSelectedAyahId] = useState<number | null>(null);
  const [openTafsirIds, setOpenTafsirIds] = useState<Record<number, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);

  // Search & Jump state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'ayah' | 'tafsir'>('ayah');
  const [searchResults, setSearchResults] = useState<AyahItem[] | null>(null);
  const [tafsirResults, setTafsirResults] = useState<
    Array<{
      ayahId: number;
      surahNumber: number;
      surahEnglishName: string;
      numberInSurah: number;
      textUthmani: string;
      tafsirText: string;
    }> | null
  >(null);
  const [jumpAyahInput, setJumpAyahInput] = useState('');
  const [bookmarkNoteDraft, setBookmarkNoteDraft] = useState('');
  const [editingNoteFor, setEditingNoteFor] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `albayan_cache_${readerTarget.mode}_${readerTarget.value}_${preferences.selectedTranslations.join(',')}_${preferences.selectedTafsir}`;

    async function load() {
      setLoading(true);
      setError(null);
      setSearchResults(null);
      setTafsirResults(null);
      try {
        let loadedAyahs: AyahItem[] = [];
        let loadedSurah: SurahSummary | null = null;

        if (readerTarget.mode === 'surah') {
          const res = await api.getSurahDetail(
            readerTarget.value,
            preferences.selectedTranslations,
            preferences.selectedTafsir,
          );
          loadedAyahs = res.ayahs;
          loadedSurah = res.surah;
        } else if (readerTarget.mode === 'juz') {
          const res = await api.getJuz(
            readerTarget.value,
            preferences.selectedTranslations,
            preferences.selectedTafsir,
          );
          loadedAyahs = res.ayahs;
        } else if (readerTarget.mode === 'hizb') {
          const res = await api.getHizb(
            readerTarget.value,
            preferences.selectedTranslations,
            preferences.selectedTafsir,
          );
          loadedAyahs = res.ayahs;
        } else {
          const res = await api.getPage(
            readerTarget.value,
            preferences.selectedTranslations,
            preferences.selectedTafsir,
          );
          loadedAyahs = res.ayahs;
        }

        if (cancelled) return;
        setAyahs(loadedAyahs);
        setActiveSurah(loadedSurah);

        try {
          localStorage.setItem(cacheKey, JSON.stringify({ loadedAyahs, loadedSurah }));
        } catch {
          // ignore cache quota
        }

        if (readerTarget.highlightAyah) {
          const target = loadedAyahs.find((a) => a.numberInSurah === readerTarget.highlightAyah);
          if (target) {
            setSelectedAyahId(target.id);
            setTimeout(() => {
              document.getElementById(`ayah-${target.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 120);
          }
        }
      } catch (err) {
        // Fallback to offline cache if available
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached && !cancelled) {
            const parsed = JSON.parse(cached) as { loadedAyahs: AyahItem[]; loadedSurah: SurahSummary | null };
            setAyahs(parsed.loadedAyahs);
            setActiveSurah(parsed.loadedSurah);
            setError(null);
            setLoading(false);
            return;
          }
        } catch {
          // ignore
        }
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Quran text.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [readerTarget, preferences.selectedTranslations, preferences.selectedTafsir]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleCopy = async (ayah: AyahItem) => {
    const trLines = Object.values(ayah.translations || {}).join('\n');
    const payload = `${ayah.textUthmani}\n\n${trLines}\n— Surah ${ayah.surahEnglishName} (${ayah.surahNumber}:${ayah.numberInSurah})`;
    try {
      await navigator.clipboard.writeText(payload);
      showToast(`Copied Ayah ${ayah.surahNumber}:${ayah.numberInSurah}`);
    } catch {
      showToast('Copy unavailable in this browser context');
    }
  };

  const handleShare = async (ayah: AyahItem) => {
    const tr = Object.values(ayah.translations || {})[0] || '';
    const text = `${ayah.textUthmani}\n${tr}\n(Quran ${ayah.surahNumber}:${ayah.numberInSurah})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Quran ${ayah.surahNumber}:${ayah.numberInSurah}`, text });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopy(ayah);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setError(null);
    try {
      if (searchMode === 'ayah') {
        const res = await api.searchAyahs(searchQuery.trim(), preferences.selectedTranslations[0] || 'en.sahih');
        setSearchResults(res.results);
        setTafsirResults(null);
      } else {
        const res = await api.searchTafsir(searchQuery.trim(), preferences.selectedTafsir || 'ar.muyassar');
        setTafsirResults(res.results);
        setSearchResults(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    }
  };

  const handleJumpAyah = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(jumpAyahInput);
    if (!Number.isInteger(num) || num < 1) return;
    const match = ayahs.find((a) => a.numberInSurah === num);
    if (match) {
      setSelectedAyahId(match.id);
      document.getElementById(`ayah-${match.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (readerTarget.mode === 'surah') {
      showToast(`Surah ${readerTarget.value} does not contain Ayah ${num}`);
    }
  };

  const maxForMode =
    readerTarget.mode === 'surah'
      ? 114
      : readerTarget.mode === 'juz'
        ? 30
        : readerTarget.mode === 'hizb'
          ? 60
          : 604;

  const toggleTranslationEdition = (editionId: string) => {
    const current = preferences.selectedTranslations;
    const exists = current.includes(editionId);
    let next = exists ? current.filter((id) => id !== editionId) : [...current, editionId];
    if (next.length === 0) next = [editionId];
    void updatePreferences({ selectedTranslations: next });
  };

  return (
    <div className="space-y-6 pb-28">
      {toast && (
        <div className="fixed top-20 right-6 z-50 rounded-lg bg-[#064E3B] text-white px-4 py-2 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Navigation & Search Controls */}
      <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Navigation Mode Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-stone-100 dark:bg-[#08130E]">
            {(['surah', 'juz', 'hizb', 'page'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => openReader({ mode, value: 1 })}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                  readerTarget.mode === mode
                    ? 'bg-white dark:bg-[#132B22] text-[#064E3B] dark:text-[#F3F0E6]'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Selector + Prev/Next */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={readerTarget.value <= 1}
              onClick={() => openReader({ mode: readerTarget.mode, value: readerTarget.value - 1 })}
              aria-label="Previous section"
              className="p-2 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-[#132B22]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              aria-label="Select reading section"
              value={readerTarget.value}
              onChange={(e) => openReader({ mode: readerTarget.mode, value: Number(e.target.value) })}
              className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs font-medium text-[#141B18] dark:text-[#F3F0E6]"
            >
              {readerTarget.mode === 'surah'
                ? surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.englishName} ({s.name})
                    </option>
                  ))
                : Array.from({ length: maxForMode }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {readerTarget.mode.toUpperCase()} {n}
                    </option>
                  ))}
            </select>

            <button
              type="button"
              disabled={readerTarget.value >= maxForMode}
              onClick={() => openReader({ mode: readerTarget.mode, value: readerTarget.value + 1 })}
              aria-label="Next section"
              className="p-2 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] disabled:opacity-40 hover:bg-stone-100 dark:hover:bg-[#132B22]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {readerTarget.mode === 'surah' && (
              <button
                type="button"
                onClick={() => void playSurah(readerTarget.value, 1)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#065F46] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Play Surah
              </button>
            )}
          </div>
        </div>

        {/* Display & Translation Settings + Search */}
        <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#1A3329] grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-6 flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 text-stone-600 dark:text-stone-300">
              <span>Arabic Size ({preferences.arabicFontSize}px)</span>
              <input
                type="range"
                min={22}
                max={48}
                value={preferences.arabicFontSize}
                onChange={(e) => void updatePreferences({ arabicFontSize: Number(e.target.value) })}
                className="w-24 accent-[#064E3B]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {translationEditions.map((ed) => {
                const active = preferences.selectedTranslations.includes(ed.id);
                return (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => toggleTranslationEdition(ed.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#064E3B] text-white border-[#064E3B]'
                        : 'border-[#D6CEBE] dark:border-[#1A3329] text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {ed.languageName}: {ed.name}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Select Tafsir source"
              value={preferences.selectedTafsir}
              onChange={(e) => void updatePreferences({ selectedTafsir: e.target.value })}
              className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-2.5 py-1.5 text-xs text-[#141B18] dark:text-[#F3F0E6]"
            >
              {tafsirEditions.map((t) => (
                <option key={t.id} value={t.id}>
                  Tafsir: {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-6 flex flex-wrap items-center gap-2 justify-end">
            <form onSubmit={handleJumpAyah} className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                value={jumpAyahInput}
                onChange={(e) => setJumpAyahInput(e.target.value)}
                placeholder="Jump Ayah #"
                className="w-24 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] text-xs font-medium hover:bg-stone-100 dark:hover:bg-[#132B22]"
              >
                Go
              </button>
            </form>

            <form onSubmit={(e) => void handleSearch(e)} className="flex items-center gap-1.5 flex-1 sm:flex-initial">
              <select
                aria-label="Search scope"
                value={searchMode}
                onChange={(e) => setSearchMode(e.target.value as 'ayah' | 'tafsir')}
                className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-2 py-1.5 text-xs"
              >
                <option value="ayah">Ayahs</option>
                <option value="tafsir">Tafsir</option>
              </select>
              <div className="relative flex-1 sm:w-52">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Arabic, Somali, English..."
                  className="w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] pl-8 pr-2.5 py-1.5 text-xs"
                />
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-medium hover:bg-[#065F46]"
              >
                Search
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Search Results Drawer */}
      {(searchResults || tafsirResults) && (
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
              Search Results ({searchResults ? searchResults.length : tafsirResults?.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setSearchResults(null);
                setTafsirResults(null);
              }}
              className="text-xs font-medium text-stone-500 hover:text-stone-900 dark:hover:text-white"
            >
              Clear Search
            </button>
          </div>

          <div className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
            {searchResults?.map((res) => (
              <div key={res.id} className="py-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>
                    {res.surahEnglishName} · {res.surahNumber}:{res.numberInSurah}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      openReader({
                        mode: 'surah',
                        value: res.surahNumber,
                        highlightAyah: res.numberInSurah,
                      })
                    }
                    className="font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline"
                  >
                    Open Verse
                  </button>
                </div>
                <p dir="rtl" lang="ar" className="font-arabic text-2xl text-right">
                  {res.textUthmani}
                </p>
                {Object.entries(res.translations || {}).map(([ed, text]) => (
                  <p key={ed} className="text-sm text-stone-700 dark:text-stone-300">
                    {text}
                  </p>
                ))}
              </div>
            ))}

            {tafsirResults?.map((res) => (
              <div key={res.ayahId} className="py-4 space-y-2">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>
                    {res.surahEnglishName} · {res.surahNumber}:{res.numberInSurah}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      openReader({
                        mode: 'surah',
                        value: res.surahNumber,
                        highlightAyah: res.numberInSurah,
                      })
                    }
                    className="font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline"
                  >
                    Open Verse
                  </button>
                </div>
                <p dir="rtl" lang="ar" className="font-arabic text-xl text-right">
                  {res.textUthmani}
                </p>
                <p dir="rtl" lang="ar" className="font-arabic text-base text-right text-stone-700 dark:text-stone-300">
                  {res.tafsirText}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Surah Header & Bismillah */}
      {activeSurah && (
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 sm:p-8 text-center space-y-3">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Surah {activeSurah.number} · {activeSurah.revelationType} · {activeSurah.ayahCount} Ayahs · Starts Page {activeSurah.startPage} · Juz {activeSurah.startJuz}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            {activeSurah.englishName} — <span dir="rtl" lang="ar" className="font-arabic">{activeSurah.name}</span>
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300">{activeSurah.englishMeaning}</p>

          {activeSurah.number !== 1 && activeSurah.number !== 9 && (
            <p dir="rtl" lang="ar" className="font-arabic text-3xl text-[#064E3B] dark:text-[#FCD34D] pt-4">
              بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-12 text-center text-sm text-stone-500">
          Loading verified Quran text...
        </div>
      ) : (
        <div className="space-y-4">
          {ayahs.map((ayah) => {
            const isBookmarked = bookmarks.some((b) => b.ayahId === ayah.id);
            const isHighlighted = selectedAyahId === ayah.id;
            const isPlayingThis = isPlaying && currentTrack?.ayahId === ayah.id;
            const tafsirOpen = Boolean(openTafsirIds[ayah.id]);

            return (
              <article
                key={ayah.id}
                id={`ayah-${ayah.id}`}
                onClick={() => setSelectedAyahId(ayah.id)}
                className={`rounded-xl border p-6 transition-colors space-y-5 ${
                  isPlayingThis
                    ? 'border-[#D97706] bg-[#FFFBEB] dark:bg-[#17261E]'
                    : isHighlighted
                      ? 'border-[#064E3B] bg-[#F2F7F4] dark:bg-[#10241C]'
                      : 'border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15]'
                }`}
              >
                {/* Top Metadata & Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                    {ayah.surahEnglishName} · {ayah.surahNumber}:{ayah.numberInSurah} · Juz {ayah.juz} · Hizb {Math.ceil(ayah.hizbQuarter / 4)} · Page {ayah.page}
                    {ayah.sajda ? ' · Sajdah' : ''}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void playSurah(ayah.surahNumber, ayah.numberInSurah)}
                      title="Play Ayah"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#152E23]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Play
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (isBookmarked) {
                          void toggleBookmark({ surahNumber: ayah.surahNumber, ayahId: ayah.id });
                        } else {
                          setEditingNoteFor(editingNoteFor === ayah.id ? null : ayah.id);
                        }
                      }}
                      title="Bookmark Ayah"
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isBookmarked
                          ? 'bg-[#B45309]/15 text-[#92400E] dark:text-[#FCD34D]'
                          : 'text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#152E23]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {isBookmarked ? 'Saved' : 'Bookmark'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy(ayah)}
                      title="Copy Ayah"
                      className="p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#152E23]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShare(ayah)}
                      title="Share Ayah"
                      className="p-1.5 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#152E23]"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void recordReadPosition({
                          surahNumber: ayah.surahNumber,
                          ayahNumber: ayah.numberInSurah,
                          globalAyahId: ayah.id,
                          page: ayah.page,
                          juz: ayah.juz,
                        });
                        void logAyahsRead(1);
                        showToast(`Marked ${ayah.surahNumber}:${ayah.numberInSurah} as last read`);
                      }}
                      title="Mark as last read position"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#064E3B] dark:text-[#10B981] hover:bg-stone-100 dark:hover:bg-[#152E23]"
                    >
                      <BookOpenCheck className="w-3.5 h-3.5" />
                      Mark Read
                    </button>
                  </div>
                </div>

                {/* Bookmark Note Input */}
                {editingNoteFor === ayah.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5E0D5] dark:border-[#1A3329]"
                  >
                    <input
                      type="text"
                      value={bookmarkNoteDraft}
                      onChange={(e) => setBookmarkNoteDraft(e.target.value)}
                      placeholder="Optional reflection note for this bookmark..."
                      className="flex-1 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void toggleBookmark({
                          surahNumber: ayah.surahNumber,
                          ayahId: ayah.id,
                          note: bookmarkNoteDraft.trim() || undefined,
                        });
                        setBookmarkNoteDraft('');
                        setEditingNoteFor(null);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-medium"
                    >
                      Save Bookmark
                    </button>
                  </div>
                )}

                {/* Arabic Uthmani Text */}
                <p
                  dir="rtl"
                  lang="ar"
                  style={{ fontSize: `${preferences.arabicFontSize}px` }}
                  className="font-arabic text-[#141B18] dark:text-[#F3F0E6] text-right"
                >
                  {ayah.textUthmani}{' '}
                  <span className="inline-block text-[#B45309] dark:text-[#F59E0B] mx-1">
                    ﴿{toArabicIndicDigits(ayah.numberInSurah)}﴾
                  </span>
                </p>

                {/* Translations */}
                {preferences.showTranslation && ayah.translations && (
                  <div className="space-y-3 pt-4 border-t border-[#E5E0D5] dark:border-[#1A3329]">
                    {Object.entries(ayah.translations).map(([edId, text]) => {
                      const meta = translationEditions.find((e) => e.id === edId);
                      return (
                        <div key={edId} className="space-y-1">
                          <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                            {meta ? `${meta.languageName} · ${meta.name} (${meta.author})` : edId}
                          </p>
                          <p
                            style={{ fontSize: `${preferences.translationFontSize}px` }}
                            className="text-stone-800 dark:text-stone-200 leading-relaxed max-w-prose"
                          >
                            {text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Verified Tafsir Accordion */}
                {ayah.tafsir && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenTafsirIds((prev) => ({ ...prev, [ayah.id]: !prev[ayah.id] }));
                      }}
                      className="text-xs font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline"
                    >
                      {tafsirOpen ? 'Hide Tafsir' : `Read Tafsir (${ayah.tafsir.editionName})`}
                    </button>
                    {tafsirOpen && (
                      <div className="mt-3 rounded-lg bg-[#F8F6F0] dark:bg-[#08130E] border border-[#E5E0D5] dark:border-[#1A3329] p-4 space-y-2">
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {ayah.tafsir.editionName} · {ayah.tafsir.author}
                        </p>
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-lg text-[#141B18] dark:text-[#F3F0E6] text-right leading-loose"
                        >
                          {ayah.tafsir.text}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
