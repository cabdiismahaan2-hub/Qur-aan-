import React, { useState } from 'react';
import { Check, Heart, Play } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { useAudio } from '../context/AudioContext.tsx';
import { api } from '../services/apiClient.ts';

export const AudioRecitersPage: React.FC = () => {
  const {
    reciters,
    refreshReciters,
    preferences,
    updatePreferences,
    surahs,
    recentAudio,
    user,
    setAuthModalOpen,
  } = useApp();
  const { playSurah } = useAudio();
  const [selectedSurah, setSelectedSurah] = useState(1);

  const handleToggleFavorite = async (reciterId: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    await api.toggleFavoriteReciter(reciterId);
    await refreshReciters();
  };

  return (
    <div className="space-y-8 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Audio Recitations &amp; Reciters
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            Verified MP3 recitations streamed via Islamic Network CDN with Surah &amp; Ayah-by-Ayah playback.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Choose Surah to play"
            value={selectedSurah}
            onChange={(e) => setSelectedSurah(Number(e.target.value))}
            className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] px-3 py-2 text-sm"
          >
            {surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {s.number}. {s.englishName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void playSurah(selectedSurah, 1)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-medium text-white hover:bg-[#065F46] whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            Play Surah
          </button>
        </div>
      </div>

      {/* Verified Reciters Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {reciters.map((r) => {
          const isSelected = preferences.selectedReciter === r.id;
          return (
            <div
              key={r.id}
              className={`rounded-xl border p-5 space-y-4 transition-colors ${
                isSelected
                  ? 'border-[#064E3B] bg-[#F2F7F4] dark:bg-[#10241C]'
                  : 'border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p dir="rtl" lang="ar" className="font-arabic text-xl text-[#064E3B] dark:text-[#FCD34D]">
                    {r.arabicName}
                  </p>
                  <h2 className="text-base font-semibold text-[#141B18] dark:text-[#F3F0E6] mt-0.5">
                    {r.name}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {r.style} · {r.bitrate} kbps · {r.surahAudioSupported ? 'Surah Download Ready' : 'Ayah Streaming'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleToggleFavorite(r.id)}
                  aria-label={`Favorite ${r.name}`}
                  className={`p-2 rounded-lg transition-colors ${
                    r.isFavorite
                      ? 'text-red-600 bg-red-50 dark:bg-red-950/40'
                      : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${r.isFavorite ? 'fill-current' : ''}`} />
                </button>
              </div>

              <p className="text-[11px] text-stone-500 dark:text-stone-400">{r.sourceAttribution}</p>

              <div className="flex items-center gap-2 pt-2 border-t border-[#E5E0D5] dark:border-[#1A3329]">
                <button
                  type="button"
                  onClick={() => void updatePreferences({ selectedReciter: r.id })}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#D6CEBE] dark:border-[#1A3329] text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#152E23]'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  {isSelected ? 'Default Reciter' : 'Set Default'}
                </button>
                <button
                  type="button"
                  onClick={() => void playSurah(selectedSurah, 1, r.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#92400E] transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  Play
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Recently Played Table */}
      <section className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-4">
        <h2 className="font-display text-2xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
          Recently Played Recitations
        </h2>
        {recentAudio.length === 0 ? (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {user
              ? 'No recitations played yet. Click Play on any Surah or reciter above.'
              : 'Sign in to sync your recently played recitations across sessions.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E0D5] dark:border-[#1A3329] text-left text-xs text-stone-500">
                  <th className="py-2 pr-4">Surah &amp; Ayah</th>
                  <th className="py-2 pr-4">Reciter</th>
                  <th className="py-2 pr-4">Played</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5] dark:divide-[#1A3329]">
                {recentAudio.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium">
                      {item.surahEnglishName} ({item.surahNumber}:{item.ayahNumber})
                    </td>
                    <td className="py-3 pr-4 text-stone-600 dark:text-stone-300">{item.reciterName}</td>
                    <td className="py-3 pr-4 font-mono-tabular text-xs text-stone-500">
                      {new Date(item.playedAt).toLocaleString()}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void playSurah(item.surahNumber, item.ayahNumber, item.reciterId)}
                        className="text-xs font-semibold text-[#064E3B] dark:text-[#10B981] hover:underline"
                      >
                        Resume
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
