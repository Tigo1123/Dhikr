// The home sky: pure logic. It follows the chosen city's real prayer times.
import { todayIn, timesOn, dayIn } from './prayer.js';

export const SKY = {
  none: '#0b6e69', night: '#0b1430', dawn: '#1c3466', day: '#0b6e69', afternoon: '#1d4e89', sunset: '#28285f',
};

// Returns the part of the day and how far the sun or moon has travelled (0 to 1).
export function skyAt(prayer, now) {
  if (!prayer.place) return { phase: 'none', body: null, travelled: 0 };
  const read = (list) => Object.fromEntries(list.map(({ id, at }) => [id, at]));
  const today = read(todayIn(prayer, now));
  if (Object.values(today).some((at) => !at)) return { phase: 'day', body: null, travelled: 0 };
  const phase = now < today.fajr ? 'night' : now < today.sunrise ? 'dawn' : now < today.asr ? 'day'
    : now < today.maghrib ? 'afternoon' : now < today.isha ? 'sunset' : 'night';
  if (now >= today.sunrise && now < today.maghrib) {
    return { phase, body: 'sun', travelled: (now - today.sunrise) / (today.maghrib - today.sunrise) };
  }
  // At night the moon marks the time from sunset to sunrise. It does not show the moon's real place.
  const offset = now < today.sunrise ? -1 : 1;
  const { year, month, day } = dayIn(prayer.place.zone, now);
  const date = new Date(Date.UTC(year, month - 1, day + offset));
  const other = read(timesOn(prayer, { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() }));
  const from = offset < 0 ? other.maghrib : today.maghrib;
  const to = offset < 0 ? today.sunrise : other.sunrise;
  if (!from || !to) return { phase, body: null, travelled: 0 };
  return { phase, body: 'moon', travelled: Math.min(1, Math.max(0, (now - from) / (to - from))) };
}
