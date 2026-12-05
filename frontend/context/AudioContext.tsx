import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../services/apiClient.ts';
import { useApp } from './AppContext.tsx';
import type { ReciterInfo, SurahSummary } from '../../shared/types.ts';

export type RepeatMode = 'none' | 'ayah' | 'surah';

interface AyahTrack {
  ayahId: number;
  numberInSurah: number;
  audioUrl: string;
}

interface AudioContextValue {
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  currentSurah: SurahSummary | null;
  currentReciter: ReciterInfo | null;
  currentAyahIndex: number;
  currentTrack: AyahTrack | null;
  totalTracks: number;
  surahDownloadUrl: string | null;
  repeatMode: RepeatMode;
  setRepeatMode: (mode: RepeatMode) => void;
  playbackRate: number;
  setPlaybackRate: (rate: number) => void;
  currentTime: number;
  duration: number;
  playSurah: (surahNumber: number, startAyahInSurah?: number, reciterOverride?: string) => Promise<void>;
  togglePlayPause: () => void;
  nextAyah: () => void;
  prevAyah: () => void;
  seekTo: (time: number) => void;
  stopAudio: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { preferences, user, refreshUserData } = useApp();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentSurah, setCurrentSurah] = useState<SurahSummary | null>(null);
  const [currentReciter, setCurrentReciter] = useState<ReciterInfo | null>(null);
  const [tracks, setTracks] = useState<AyahTrack[]>([]);
  const [currentAyahIndex, setCurrentAyahIndex] = useState(0);
  const [surahDownloadUrl, setSurahDownloadUrl] = useState<string | null>(null);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const repeatRef = useRef(repeatMode);
  repeatRef.current = repeatMode;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const indexRef = useRef(currentAyahIndex);
  indexRef.current = currentAyahIndex;

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onDurationChange = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setError('Audio stream could not be loaded. Check your connection or try another reciter.');
      setIsPlaying(false);
      setIsLoading(false);
    };
    const onEnded = () => {
      const list = tracksRef.current;
      const idx = indexRef.current;
      if (repeatRef.current === 'ayah') {
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      if (idx + 1 < list.length) {
        const nextIdx = idx + 1;
        setCurrentAyahIndex(nextIdx);
        audio.src = list[nextIdx].audioUrl;
        audio.playbackRate = playbackRate;
        void audio.play();
      } else if (repeatRef.current === 'surah' && list.length > 0) {
        setCurrentAyahIndex(0);
        audio.src = list[0].audioUrl;
        audio.playbackRate = playbackRate;
        void audio.play();
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const loadAndPlayIndex = useCallback(
    async (list: AyahTrack[], idx: number, surah: SurahSummary, reciter: ReciterInfo) => {
      const audio = audioRef.current;
      if (!audio || !list[idx]) return;
      setError(null);
      setCurrentAyahIndex(idx);
      audio.src = list[idx].audioUrl;
      audio.playbackRate = playbackRate;
      try {
        await audio.play();
        if ('mediaSession' in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: `${surah.englishName} · Ayah ${list[idx].numberInSurah}`,
            artist: reciter.name,
            album: 'Al-Bayan Holy Quran',
          });
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Playback blocked by browser');
      }
    },
    [playbackRate],
  );

  const playSurah = useCallback(
    async (surahNumber: number, startAyahInSurah = 1, reciterOverride?: string) => {
      setIsLoading(true);
      setError(null);
      try {
        const reciterId = reciterOverride || preferences.selectedReciter || 'ar.alafasy';
        const data = await api.getSurahAudio(surahNumber, reciterId);
        setCurrentSurah(data.surah);
        setCurrentReciter(data.reciter);
        setSurahDownloadUrl(data.surahDownloadUrl);
        setTracks(data.ayahTracks);

        const targetIdx = Math.max(
          0,
          data.ayahTracks.findIndex((t) => t.numberInSurah === startAyahInSurah),
        );
        await loadAndPlayIndex(data.ayahTracks, targetIdx, data.surah, data.reciter);

        if (user) {
          void api
            .logRecentAudio({
              reciterId: data.reciter.id,
              surahNumber: data.surah.number,
              ayahNumber: startAyahInSurah,
            })
            .then(() => refreshUserData())
            .catch(() => undefined);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load audio');
      } finally {
        setIsLoading(false);
      }
    },
    [preferences.selectedReciter, loadAndPlayIndex, user, refreshUserData],
  );

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      void audio.play().catch(() => setError('Unable to resume playback'));
    } else {
      audio.pause();
    }
  };

  const nextAyah = () => {
    if (!currentSurah || !currentReciter) return;
    if (currentAyahIndex + 1 < tracks.length) {
      void loadAndPlayIndex(tracks, currentAyahIndex + 1, currentSurah, currentReciter);
    }
  };

  const prevAyah = () => {
    if (!currentSurah || !currentReciter) return;
    if (currentAyahIndex > 0) {
      void loadAndPlayIndex(tracks, currentAyahIndex - 1, currentSurah, currentReciter);
    }
  };

  const seekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setIsPlaying(false);
    setCurrentSurah(null);
    setTracks([]);
  };

  return (
    <AudioContext.Provider
      value={{
        isPlaying,
        isLoading,
        error,
        currentSurah,
        currentReciter,
        currentAyahIndex,
        currentTrack: tracks[currentAyahIndex] || null,
        totalTracks: tracks.length,
        surahDownloadUrl,
        repeatMode,
        setRepeatMode,
        playbackRate,
        setPlaybackRate,
        currentTime,
        duration,
        playSurah,
        togglePlayPause,
        nextAyah,
        prevAyah,
        seekTo,
        stopAudio,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
};

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used inside AudioProvider');
  return ctx;
}
