import React, { useEffect, useState } from 'react';
import { Compass, MapPin, Save } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { api } from '../services/apiClient.ts';
import type { PrayerTimesResponse } from '../../shared/types.ts';

const CITY_PRESETS = [
  { city: 'Mecca', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262, method: 'UmmAlQura' },
  { city: 'Mogadishu', country: 'Somalia', lat: 2.0469, lng: 45.3182, method: 'MuslimWorldLeague' },
  { city: 'London', country: 'United Kingdom', lat: 51.5072, lng: -0.1276, method: 'MoonsightingCommittee' },
  { city: 'Istanbul', country: 'Turkey', lat: 41.0082, lng: 28.9784, method: 'Turkey' },
  { city: 'New York', country: 'United States', lat: 40.7128, lng: -74.006, method: 'NorthAmerica' },
  { city: 'Cairo', country: 'Egypt', lat: 30.0444, lng: 31.2357, method: 'Egyptian' },
];

const METHODS = [
  ['UmmAlQura', 'Umm Al-Qura University, Makkah'],
  ['MuslimWorldLeague', 'Muslim World League (MWL)'],
  ['NorthAmerica', 'ISNA (North America)'],
  ['Egyptian', 'Egyptian General Authority'],
  ['Karachi', 'University of Islamic Sciences, Karachi'],
  ['Turkey', 'Diyanet (Turkey)'],
  ['MoonsightingCommittee', 'Moonsighting Committee Worldwide'],
  ['Dubai', 'Dubai'],
  ['Qatar', 'Qatar'],
  ['Kuwait', 'Kuwait'],
  ['Singapore', 'Singapore'],
  ['Tehran', 'Tehran'],
];

export const PrayerQiblaPage: React.FC = () => {
  const { user, preferences, updatePreferences } = useApp();
  const [city, setCity] = useState('Mecca');
  const [country, setCountry] = useState('Saudi Arabia');
  const [lat, setLat] = useState(21.4225);
  const [lng, setLng] = useState(39.8262);
  const [method, setMethod] = useState('UmmAlQura');
  const [madhab, setMadhab] = useState<'Shafi' | 'Hanafi'>('Shafi');
  const [hijriAdjustment, setHijriAdjustment] = useState(0);
  const [data, setData] = useState<PrayerTimesResponse | null>(null);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      api
        .getPrayerSettings()
        .then(({ settings }) => {
          setCity(settings.city);
          setCountry(settings.country);
          setLat(settings.latitude);
          setLng(settings.longitude);
          setMethod(settings.calculationMethod);
          setMadhab(settings.madhab);
          setHijriAdjustment(settings.hijriAdjustment);
        })
        .catch(() => undefined);
    }
  }, [user]);

  useEffect(() => {
    api
      .getPrayerTimes({ lat, lng, city, country, method, madhab, hijriAdjustment })
      .then(setData)
      .catch(() => undefined);
  }, [lat, lng, city, country, method, madhab, hijriAdjustment]);

  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) {
      setLocationMsg('Geolocation is not supported in this browser.');
      return;
    }
    setLocationMsg('Requesting location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(4)));
        setLng(Number(pos.coords.longitude.toFixed(4)));
        setCity('Current Location');
        setCountry('GPS');
        setLocationMsg('Location updated via browser GPS.');
      },
      (err) => {
        setLocationMsg(`Location permission denied or unavailable (${err.message}). Select a city preset instead.`);
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const handleSaveSettings = async () => {
    if (!user) {
      setLocationMsg('Sign in to persist prayer settings to your profile.');
      return;
    }
    setSaving(true);
    try {
      await api.updatePrayerSettings({
        city,
        country,
        latitude: lat,
        longitude: lng,
        calculationMethod: method,
        madhab,
        hijriAdjustment,
      });
      setLocationMsg('Prayer settings saved to your account.');
    } catch (err) {
      setLocationMsg(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#141B18] dark:text-[#F3F0E6]">
            Prayer Times, Hijri Calendar &amp; Qibla
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            Astronomical prayer calculations powered by Adhan with customizable calculation methods.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseBrowserLocation}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] px-3.5 py-2 text-xs font-medium hover:bg-stone-50 dark:hover:bg-[#132B22]"
          >
            <MapPin className="w-3.5 h-3.5 text-[#064E3B] dark:text-[#10B981]" />
            Use My Location
          </button>
          <button
            type="button"
            onClick={() => void handleSaveSettings()}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#064E3B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#065F46]"
          >
            <Save className="w-3.5 h-3.5" />
            Save Settings
          </button>
        </div>
      </div>

      {locationMsg && (
        <div className="rounded-lg border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] px-4 py-2.5 text-xs text-stone-700 dark:text-stone-300">
          {locationMsg}
        </div>
      )}

      {/* Main Grid: Prayer Schedule + Qibla Compass */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E0D5] dark:border-[#1A3329]">
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">Hijri Calendar</p>
              <p className="font-display text-2xl font-bold text-[#064E3B] dark:text-[#FCD34D]">
                {data?.hijri.formatted || 'Loading...'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-stone-500 dark:text-stone-400">Location</p>
              <p className="text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6]">
                {city}, {country}
              </p>
            </div>
          </div>

          {data && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ['Fajr', data.times.fajr],
                ['Sunrise', data.times.sunrise],
                ['Dhuhr', data.times.dhuhr],
                ['Asr', data.times.asr],
                ['Maghrib', data.times.maghrib],
                ['Isha', data.times.isha],
              ].map(([name, time]) => {
                const isNext = data.nextPrayer?.name === name;
                const isRamadanHighlight =
                  preferences.ramadanMode && (name === 'Fajr' || name === 'Maghrib');
                return (
                  <div
                    key={name}
                    className={`rounded-lg border p-4 ${
                      isNext
                        ? 'border-[#064E3B] bg-[#F2F7F4] dark:bg-[#10241C]'
                        : isRamadanHighlight
                          ? 'border-[#D97706] bg-[#FFFBEB] dark:bg-[#1E1A0F]'
                          : 'border-[#E5E0D5] dark:border-[#1A3329]'
                    }`}
                  >
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {name}
                      {isNext ? ' · Next' : ''}
                      {isRamadanHighlight ? (name === 'Fajr' ? ' · Suhoor' : ' · Iftar') : ''}
                    </p>
                    <p className="mt-1 text-2xl font-mono-tabular font-semibold text-[#141B18] dark:text-[#F3F0E6]">
                      {time}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Method & Presets */}
          <div className="pt-4 border-t border-[#E5E0D5] dark:border-[#1A3329] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              City Preset
              <select
                value=""
                onChange={(e) => {
                  const preset = CITY_PRESETS.find((p) => p.city === e.target.value);
                  if (preset) {
                    setCity(preset.city);
                    setCountry(preset.country);
                    setLat(preset.lat);
                    setLng(preset.lng);
                    setMethod(preset.method);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
              >
                <option value="" disabled>
                  Select City Preset...
                </option>
                {CITY_PRESETS.map((p) => (
                  <option key={p.city} value={p.city}>
                    {p.city}, {p.country}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Calculation Method
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
              >
                {METHODS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Asr Juristic Method (Madhab)
              <select
                value={madhab}
                onChange={(e) => setMadhab(e.target.value as 'Shafi' | 'Hanafi')}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
              >
                <option value="Shafi">Standard (Shafi, Maliki, Hanbali)</option>
                <option value="Hanafi">Hanafi</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              Hijri Adjustment (Days)
              <select
                value={hijriAdjustment}
                onChange={(e) => setHijriAdjustment(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#D6CEBE] dark:border-[#1A3329] bg-[#F8F6F0] dark:bg-[#07110D] px-3 py-2 text-xs"
              >
                {[-2, -1, 0, 1, 2].map((d) => (
                  <option key={d} value={d}>
                    {d > 0 ? `+${d}` : d} days
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Qibla Compass & Ramadan Mode */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-6 flex flex-col items-center text-center space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6]">
              <Compass className="w-4 h-4 text-[#064E3B] dark:text-[#10B981]" />
              Qibla Direction
            </div>

            <div className="relative w-52 h-52 flex items-center justify-center">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <circle
                  cx="100"
                  cy="100"
                  r="90"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-[#D6CEBE] dark:text-[#1A3329]"
                />
                <circle
                  cx="100"
                  cy="100"
                  r="72"
                  fill="none"
                  stroke="currentColor"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                  className="text-stone-300 dark:text-stone-700"
                />
                <text x="100" y="24" textAnchor="middle" className="fill-stone-500 text-[11px] font-semibold">
                  N
                </text>
                <text x="180" y="104" textAnchor="middle" className="fill-stone-500 text-[11px]">
                  E
                </text>
                <text x="100" y="186" textAnchor="middle" className="fill-stone-500 text-[11px]">
                  S
                </text>
                <text x="20" y="104" textAnchor="middle" className="fill-stone-500 text-[11px]">
                  W
                </text>

                <g transform={`rotate(${data?.qiblaDirectionDegrees || 0} 100 100)`}>
                  <polygon points="100,26 108,102 100,92 92,102" fill="#064E3B" />
                  <polygon points="100,174 106,102 100,108 94,102" fill="#D6CEBE" />
                  <circle cx="100" cy="100" r="6" fill="#D97706" />
                </g>
              </svg>
            </div>

            <div>
              <p className="text-3xl font-mono-tabular font-bold text-[#064E3B] dark:text-[#10B981]">
                {data?.qiblaDirectionDegrees ?? 0}°
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                Clockwise from True North ({lat.toFixed(2)}, {lng.toFixed(2)})
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E0D5] dark:border-[#1A3329] bg-white dark:bg-[#0C1B15] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#141B18] dark:text-[#F3F0E6]">
                Ramadan &amp; Daily Reminders
              </h3>
              <button
                type="button"
                onClick={() => void updatePreferences({ ramadanMode: !preferences.ramadanMode })}
                className={`px-3 py-1 rounded-md text-xs font-medium ${
                  preferences.ramadanMode
                    ? 'bg-[#B45309] text-white'
                    : 'border border-[#D6CEBE] dark:border-[#1A3329]'
                }`}
              >
                {preferences.ramadanMode ? 'Ramadan On' : 'Enable Ramadan Mode'}
              </button>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Highlights Suhoor (Fajr) and Iftar (Maghrib) windows and displays your 30-day Juz completion cadence.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
