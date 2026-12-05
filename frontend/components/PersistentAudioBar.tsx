import React from 'react';
import { Download, Pause, Play, Repeat, Repeat1, SkipBack, SkipForward, X } from 'lucide-react';
import { useAudio, type RepeatMode } from '../context/AudioContext.tsx';

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PersistentAudioBar: React.FC = () => {
  const {
    isPlaying,
    isLoading,
    error,
    currentSurah,
    currentReciter,
    currentTrack,
    totalTracks,
    surahDownloadUrl,
    repeatMode,
    setRepeatMode,
    playbackRate,
    setPlaybackRate,
    currentTime,
    duration,
    togglePlayPause,
    nextAyah,
    prevAyah,
    seekTo,
    stopAudio,
  } = useAudio();

  if (!currentSurah) return null;

  const cycleRepeat = () => {
    const order: RepeatMode[] = ['none', 'ayah', 'surah'];
    const next = order[(order.indexOf(repeatMode) + 1) % order.length];
    setRepeatMode(next);
  };

  const speeds = [0.75, 1, 1.25, 1.5];

  return (
    <div
      role="region"
      aria-label="Quran Audio Player"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[#E5E0D5] dark:border-[#1A3329] bg-white/95 dark:bg-[#0A1812]/95 backdrop-blur-md px-4 lg:px-8 py-2.5"
    >
      <div className="max-w-7xl mx-auto flex flex-col gap-2">
        {error && (
          <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6] truncate">
              {currentSurah.englishName} · Ayah {currentTrack?.numberInSurah ?? 1} of {totalTracks}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
              {currentReciter?.name || 'Verified Reciter'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prevAyah}
              aria-label="Previous Ayah"
              className="p-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#132B22] transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              disabled={isLoading}
              aria-label={isPlaying ? 'Pause recitation' : 'Play recitation'}
              className="w-10 h-10 rounded-full bg-[#064E3B] text-white flex items-center justify-center hover:bg-[#065F46] transition-colors disabled:opacity-50"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={nextAyah}
              aria-label="Next Ayah"
              className="p-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#132B22] transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              title={`Repeat: ${repeatMode}`}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
                repeatMode !== 'none'
                  ? 'bg-[#064E3B]/10 text-[#064E3B] dark:bg-[#10B981]/20 dark:text-[#6EE7B7]'
                  : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-[#132B22]'
              }`}
            >
              {repeatMode === 'ayah' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline capitalize">{repeatMode === 'none' ? 'Repeat' : repeatMode}</span>
            </button>

            <select
              aria-label="Playback speed"
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              className="rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-transparent px-2 py-1 text-xs font-mono-tabular text-[#141B18] dark:text-[#F3F0E6]"
            >
              {speeds.map((s) => (
                <option key={s} value={s} className="bg-white dark:bg-[#0C1B15]">
                  {s}x
                </option>
              ))}
            </select>

            {surahDownloadUrl && (
              <a
                href={surahDownloadUrl}
                download={`Surah-${currentSurah.number}.mp3`}
                target="_blank"
                rel="noopener noreferrer"
                title="Download Surah MP3"
                className="p-2 rounded-lg text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#132B22] transition-colors"
              >
                <Download className="w-4 h-4" />
              </a>
            )}

            <button
              type="button"
              onClick={stopAudio}
              aria-label="Close audio player"
              className="p-2 rounded-lg text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 w-10">
            {formatSec(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Audio progress"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => seekTo(Number(e.target.value))}
            className="flex-1 accent-[#064E3B] dark:accent-[#10B981] h-1.5 cursor-pointer"
          />
          <span className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 w-10 text-right">
            {formatSec(duration)}
          </span>
        </div>
      </div>
    </div>
  );
};
