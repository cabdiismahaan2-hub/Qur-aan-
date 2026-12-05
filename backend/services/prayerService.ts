import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Qibla } from 'adhan';
import type { PrayerTimesResponse } from '../../shared/types.ts';

function resolveMethod(name: string) {
  switch (name) {
    case 'MuslimWorldLeague':
      return CalculationMethod.MuslimWorldLeague();
    case 'NorthAmerica':
      return CalculationMethod.NorthAmerica();
    case 'Egyptian':
      return CalculationMethod.Egyptian();
    case 'Karachi':
      return CalculationMethod.Karachi();
    case 'Dubai':
      return CalculationMethod.Dubai();
    case 'Qatar':
      return CalculationMethod.Qatar();
    case 'Kuwait':
      return CalculationMethod.Kuwait();
    case 'MoonsightingCommittee':
      return CalculationMethod.MoonsightingCommittee();
    case 'Singapore':
      return CalculationMethod.Singapore();
    case 'Turkey':
      return CalculationMethod.Turkey();
    case 'Tehran':
      return CalculationMethod.Tehran();
    case 'UmmAlQura':
    default:
      return CalculationMethod.UmmAlQura();
  }
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function getHijriDate(adjustmentDays = 0, baseDate = new Date()) {
  const adjusted = new Date(baseDate.getTime() + adjustmentDays * 86400000);
  const formatter = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const parts = formatter.formatToParts(adjusted);
  const day = parts.find((p) => p.type === 'day')?.value || '';
  const month = parts.find((p) => p.type === 'month')?.value || '';
  const year = parts.find((p) => p.type === 'year')?.value || '';
  return {
    formatted: formatter.format(adjusted),
    day,
    month,
    year,
  };
}

export function computePrayerTimes(params: {
  latitude: number;
  longitude: number;
  city: string;
  country: string;
  calculationMethod: string;
  madhab: 'Shafi' | 'Hanafi';
  hijriAdjustment?: number;
  date?: Date;
}): PrayerTimesResponse {
  const targetDate = params.date || new Date();
  const coordinates = new Coordinates(params.latitude, params.longitude);
  const calcParams = resolveMethod(params.calculationMethod);
  calcParams.madhab = params.madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;

  const pt = new PrayerTimes(coordinates, targetDate, calcParams);
  const next = pt.nextPrayer(targetDate);
  const nextMap: Record<string, { name: string; date: Date }> = {
    fajr: { name: 'Fajr', date: pt.fajr },
    sunrise: { name: 'Sunrise', date: pt.sunrise },
    dhuhr: { name: 'Dhuhr', date: pt.dhuhr },
    asr: { name: 'Asr', date: pt.asr },
    maghrib: { name: 'Maghrib', date: pt.maghrib },
    isha: { name: 'Isha', date: pt.isha },
  };
  const nextEntry = next && next !== 'none' ? nextMap[next] : null;
  const qiblaBearing = Qibla(coordinates);

  return {
    date: targetDate.toISOString().slice(0, 10),
    hijri: getHijriDate(params.hijriAdjustment || 0, targetDate),
    location: {
      city: params.city,
      country: params.country,
      latitude: params.latitude,
      longitude: params.longitude,
    },
    calculationMethod: params.calculationMethod,
    madhab: params.madhab,
    times: {
      fajr: formatTime(pt.fajr),
      sunrise: formatTime(pt.sunrise),
      dhuhr: formatTime(pt.dhuhr),
      asr: formatTime(pt.asr),
      maghrib: formatTime(pt.maghrib),
      isha: formatTime(pt.isha),
    },
    nextPrayer: nextEntry ? { name: nextEntry.name, time: formatTime(nextEntry.date) } : null,
    qiblaDirectionDegrees: Number(qiblaBearing.toFixed(2)),
  };
}

export function computeQiblaDirection(latitude: number, longitude: number) {
  const coordinates = new Coordinates(latitude, longitude);
  return {
    latitude,
    longitude,
    qiblaDirectionDegrees: Number(Qibla(coordinates).toFixed(2)),
    kaabaCoordinates: { latitude: 21.4225, longitude: 39.8262 },
  };
}
