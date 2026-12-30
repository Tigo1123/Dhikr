// Prayer times: pure logic, no DOM. Every time is an exact instant, and is only
// turned into a clock time with the chosen city's time zone, never the phone's.
import {
  CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla,
} from './vendor/adhan.js';

export const PRAYER_KEY = 'dhikr-prayer';
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const MAX_MINUTES = 60;
export const NAMES = {
  fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
};
export const METHODS = {
  MuslimWorldLeague: 'رابطة العالم الإسلامي',
  Egyptian: 'الهيئة المصرية العامة للمساحة',
  UmmAlQura: 'جامعة أم القرى بمكة المكرمة',
  Karachi: 'جامعة العلوم الإسلامية بكراتشي',
  Dubai: 'دبي والإمارات',
  Qatar: 'قطر',
  Kuwait: 'الكويت',
  Singapore: 'سنغافورة وماليزيا وإندونيسيا',
  Turkey: 'تركيا (تقريب لحساب ديانت)',
  MoonsightingCommittee: 'لجنة رؤية الهلال (أمريكا الشمالية وبريطانيا)',
  NorthAmerica: 'الجمعية الإسلامية لأمريكا الشمالية',
  Tehran: 'معهد الجيوفيزياء بجامعة طهران',
};
export const ASR = { shafi: 'المالكي والشافعي والحنبلي', hanafi: 'الحنفي' };

// Suggestions follow adhan's METHODS.md, and the regions IslamicFinder lists for
// the Egyptian, Karachi and Umm al-Qura methods. Anywhere else: Muslim World League.
const SUGGESTED = {
  EG: 'Egyptian', SD: 'Egyptian', SY: 'Egyptian', IQ: 'Egyptian', LB: 'Egyptian',
  SA: 'UmmAlQura', YE: 'UmmAlQura', OM: 'UmmAlQura', BH: 'UmmAlQura',
  AE: 'Dubai', QA: 'Qatar', KW: 'Kuwait', TR: 'Turkey', IR: 'Tehran',
  PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi',
  SG: 'Singapore', MY: 'Singapore', ID: 'Singapore',
  US: 'MoonsightingCommittee', CA: 'MoonsightingCommittee', GB: 'MoonsightingCommittee',
};
export const suggestedMethod = (country) => SUGGESTED[country] ?? 'MuslimWorldLeague';
export const methodOf = ({ method, place }) => (method === 'auto' ? suggestedMethod(place?.country) : method);

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const inRange = (value, limit) => typeof value === 'number' && Math.abs(value) <= limit;

function validZone(zone) {
  try { return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone })) && typeof zone === 'string'; } catch { return false; }
}

export function restorePrayer(text) {
  let saved;
  try { saved = JSON.parse(text); } catch {}
  const place = saved?.place;
  const good = typeof place?.name === 'string' && inRange(place.lat, 90) && inRange(place.lon, 180) && validZone(place.zone);
  const minutes = (id) => (Number.isInteger(saved?.minutes?.[id]) && inRange(saved.minutes[id], MAX_MINUTES) ? saved.minutes[id] : 0);
  const clock = (id, fallback) => (CLOCK.test(saved?.clock?.[id]) ? saved.clock[id] : fallback);
  return {
    place: good ? {
      name: place.name, country: String(place.country ?? ''), lat: place.lat, lon: place.lon, zone: place.zone, gps: place.gps === true,
    } : null,
    method: Object.hasOwn(METHODS, saved?.method ?? '') ? saved.method : 'auto',
    asr: saved?.asr === 'hanafi' ? 'hanafi' : 'shafi',
    minutes: Object.fromEntries(PRAYERS.map((id) => [id, minutes(id)])),
    alerts: Object.fromEntries([...PRAYERS, 'morning', 'evening'].map((id) => [id, saved?.alerts?.[id] === true])),
    clock: { morning: clock('morning', '06:30'), evening: clock('evening', '17:00') },
  };
}

// The calendar date in a time zone, as { year, month, day }.
export function dayIn(zone, date) {
  const parts = new Intl.DateTimeFormat('en-u-ca-gregory-nu-latn', {
    timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(date);
  const read = (type) => Number(parts.find((part) => part.type === type).value);
  return { year: read('year'), month: read('month'), day: read('day') };
}
const shiftDay = ({ year, month, day }, by) => {
  const date = new Date(Date.UTC(year, month - 1, day + by));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

const hijriMonth = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', month: 'numeric' });
const isRamadan = ({ year, month, day }) => parseInt(hijriMonth.format(Date.UTC(year, month - 1, day, 12)), 10) === 9;

// All six times of one calendar day. A time that cannot be worked out, as in
// the far north in summer, is null and is never guessed.
export function timesOn(prayer, date) {
  const { place, minutes } = prayer;
  const method = methodOf(prayer);
  const coordinates = new Coordinates(place.lat, place.lon);
  const params = CalculationMethod[method]();
  params.madhab = prayer.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  Object.assign(params.adjustments, minutes);
  // adhan's guide: Umm al-Qura sets Isha 30 minutes later in Ramadan.
  if (method === 'UmmAlQura' && isRamadan(date)) params.adjustments.isha += 30;
  // adhan reads only the local year, month and day. Noon is never skipped by a clock change.
  const times = new PrayerTimes(coordinates, new Date(date.year, date.month - 1, date.day, 12), params);
  return Object.keys(NAMES).map((id) => ({ id, at: Number.isNaN(+times[id]) ? null : times[id] }));
}

export const todayIn = (prayer, now) => timesOn(prayer, dayIn(prayer.place.zone, now));

// Prayers from yesterday to the day after tomorrow, in order. Yesterday matters
// because a late Isha can fall after midnight.
export function prayersAround(prayer, now) {
  const today = dayIn(prayer.place.zone, now);
  return [-1, 0, 1, 2].flatMap((offset) => timesOn(prayer, shiftDay(today, offset))
    .filter(({ id, at }) => at && id !== 'sunrise').map((entry) => ({ ...entry, offset })))
    .sort((a, b) => a.at - b.at);
}
export const nextPrayer = (prayer, now) => prayersAround(prayer, now).find(({ at }) => at > now) ?? null;

export const clockIn = (zone, date) => new Intl.DateTimeFormat('ar-u-nu-arab', {
  timeZone: zone, hour: 'numeric', minute: '2-digit', hour12: true,
}).format(date);
export const dateIn = (zone, date) => new Intl.DateTimeFormat('ar-u-ca-gregory-nu-arab', {
  timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
}).format(date);

export function countdown(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const pad = (value) => String(value).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

// Do the phone and the city show the same clock right now?
export function sameClock(zone, date) {
  const read = (timeZone) => new Intl.DateTimeFormat('en-u-nu-latn', { timeZone, dateStyle: 'short', timeStyle: 'short' }).format(date);
  return read(zone) === read(undefined);
}

export const qiblaFrom = ({ lat, lon }) => Qibla(new Coordinates(lat, lon));

// ---- Alerts. They can only be shown while the app is open.
const LATE = 5 * 60_000;
export function alertsBetween(prayer, after, now) {
  const from = Math.max(+after, now - LATE);
  const due = [];
  if (prayer.place) {
    for (const { id, at } of prayersAround(prayer, now)) {
      if (prayer.alerts[id]) due.push({ id, at, title: `حان وقت صلاة ${NAMES[id]}`, body: `${prayer.place.name} · ${clockIn(prayer.place.zone, at)}`, url: '#/times' });
    }
  }
  for (const [id, title] of [['morning', 'أذكار الصباح'], ['evening', 'أذكار المساء']]) {
    if (!prayer.alerts[id]) continue;
    const [hour, minute] = prayer.clock[id].split(':').map(Number);
    for (const offset of [-1, 0]) {
      due.push({ id, at: new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, minute), title, body: 'اضغط لفتح الأذكار', url: `#/read/${id}` });
    }
  }
  return due.filter(({ at }) => at > from && at <= now);
}
