import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  METHODS, alertsBetween, clockIn, countdown, dayIn, methodOf, nextPrayer, qiblaFrom, restorePrayer, suggestedMethod, timesOn, todayIn,
} from '../dist/prayer.js';
import { nearestCity, readCities, searchCities } from '../dist/places.js';
import { judge, readSensor, remember, turn } from '../dist/compass.js';
import { declination } from '../dist/declination.js';

const cities = readCities(JSON.parse(readFileSync(new URL('../dist/api/cities.json', import.meta.url))));
const city = (latin, country) => {
  const found = cities.find((entry) => entry.latin === latin && entry.country === country);
  assert.ok(found, latin);
  return found;
};
const setup = (latin, country, more = {}) => ({ ...restorePrayer(null), ...more, place: { ...city(latin, country), gps: false } });
const cairo = setup('Cairo', 'EG');
const kigali = setup('Kigali', 'RW');
const at24 = (zone, date) => date.toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
const minutes = (clock) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

// Read on 2026-12-30 from the Egyptian General Survey Authority's own page:
// https://www.esa.gov.eg/praytimes.aspx
const SURVEY = {
  '2026-06-22': ['04:08', '05:54', '12:57', '16:33', '20:00', '21:33'],
  '2026-09-22': ['05:16', '06:43', '12:48', '16:15', '18:52', '20:09'],
  '2026-12-30': ['05:18', '06:50', '11:57', '14:46', '17:05', '18:27'],
};
test('Cairo stays within a minute of the official Egyptian timetable', () => {
  for (const [day, official] of Object.entries(SURVEY)) {
    const [year, month, date] = day.split('-').map(Number);
    timesOn(cairo, { year, month, day: date }).forEach(({ id, at }, index) => {
      const gap = Math.abs(minutes(at24('Africa/Cairo', at)) - minutes(official[index]));
      assert.ok(gap <= 1, `${day} ${id}: ${gap} minutes`);
    });
  }
});

test('the next prayer moves to tomorrow\'s Fajr after Isha, also across midnight', () => {
  const next = (text) => { const { id, offset, at } = nextPrayer(kigali, new Date(text)); return [id, offset, at24('Africa/Kigali', at)]; };
  assert.deepEqual(next('2026-12-30T12:00:00+02:00').slice(0, 2), ['dhuhr', 0]);
  assert.deepEqual(next('2026-12-30T21:00:00+02:00').slice(0, 2), ['fajr', 1]);
  assert.deepEqual(next('2026-12-30T23:59:59+02:00').slice(0, 2), ['fajr', 1]);
  assert.deepEqual(next('2026-12-31T00:00:00+02:00').slice(0, 2), ['fajr', 0]);
  assert.equal(next('2026-12-30T23:59:59+02:00')[2], next('2026-12-31T00:00:00+02:00')[2]);
  // At the very second of a prayer, the one after it is next.
  const { at } = nextPrayer(kigali, new Date('2026-12-30T12:00:00+02:00'));
  assert.equal(nextPrayer(kigali, at).id, 'asr');
});

test('the city decides the date and clock, not the phone', () => {
  const now = new Date('2026-12-30T22:30:00Z'); // already the 31st in Cairo
  assert.deepEqual(dayIn('Africa/Cairo', now), { year: 2026, month: 12, day: 31 });
  assert.deepEqual(dayIn('America/New_York', now), { year: 2026, month: 12, day: 30 });
  assert.deepEqual(todayIn(cairo, now), timesOn(cairo, { year: 2026, month: 12, day: 31 }));
  assert.match(clockIn('Africa/Cairo', new Date('2026-06-22T17:00:00Z')), /^٨:٠٠/); // summer time
});

test('Cairo keeps the right times through both clock changes of 2026', () => {
  for (const [month, day] of [[4, 23], [4, 24], [4, 25], [10, 29], [10, 30], [10, 31]]) {
    const all = timesOn(cairo, { year: 2026, month, day });
    assert.ok(all.every(({ at }) => dayIn('Africa/Cairo', at).day === day), `${month}/${day}`);
    assert.ok(all.every(({ at }, index) => !index || at > all[index - 1].at));
  }
});

test('methods, Asr and manual minutes change the times', () => {
  const day = { year: 2026, month: 12, day: 30 };
  const read = (prayer, id) => timesOn(prayer, day).find((entry) => entry.id === id).at;
  assert.equal(methodOf(cairo), 'Egyptian');
  assert.equal(methodOf(kigali), 'MuslimWorldLeague');
  assert.equal(methodOf({ ...cairo, method: 'Karachi' }), 'Karachi');
  for (const id of Object.keys(METHODS)) assert.ok(timesOn({ ...cairo, method: id }, day).every(({ at }) => at), id);
  assert.ok(read({ ...cairo, asr: 'hanafi' }, 'asr') > read(cairo, 'asr'));
  const later = { ...cairo, minutes: { ...cairo.minutes, fajr: 3, isha: -2 } };
  assert.equal(read(later, 'fajr') - read(cairo, 'fajr'), 180_000);
  assert.equal(read(later, 'isha') - read(cairo, 'isha'), -120_000);
  assert.equal(+read(later, 'dhuhr'), +read(cairo, 'dhuhr'));
});

test('Umm al-Qura Isha is 90 minutes after Maghrib, and 120 in Ramadan', () => {
  const makkah = setup('Makkah', 'SA');
  assert.equal(methodOf(makkah), 'UmmAlQura');
  const gap = (month, day) => { const all = timesOn(makkah, { year: 2026, month, day }); return (all[5].at - all[4].at) / 60_000; };
  assert.equal(gap(1, 10), 90);
  assert.equal(gap(3, 1), 120);
});

test('a place without a normal night gives no invented time', () => {
  const north = { ...kigali, place: { name: 'x', country: 'NO', lat: 69.65, lon: 18.96, zone: 'Europe/Oslo', gps: false } };
  const all = timesOn(north, { year: 2026, month: 6, day: 21 });
  assert.equal(all.find(({ id }) => id === 'maghrib').at, null);
  assert.ok(all.find(({ id }) => id === 'dhuhr').at);
  nextPrayer(north, new Date('2026-06-21T10:00:00Z'));
});

test('saved prayer settings are restored, and bad values fall back', () => {
  const saved = { ...cairo, place: { name: 'القاهرة', country: 'EG', lat: 30.06, lon: 31.25, zone: 'Africa/Cairo', gps: true }, method: 'Qatar', asr: 'hanafi' };
  assert.deepEqual(restorePrayer(JSON.stringify(saved)), saved);
  const empty = restorePrayer(null);
  assert.equal(empty.place, null);
  for (const bad of ['', '{', 'null', '7', '[]', '{"place":{"name":"x","lat":200,"lon":0,"zone":"Africa/Cairo"},"method":"toString","asr":"x","minutes":{"fajr":999},"alerts":{"fajr":"yes"},"clock":{"morning":"25:00"}}',
    '{"place":{"name":"x","lat":1,"lon":0,"zone":"Moon/Base"}}', '{"place":{"name":"x","lat":1,"lon":0}}']) {
    assert.deepEqual(restorePrayer(bad), empty, bad);
  }
});

test('the countdown is written as hours, minutes and seconds', () => {
  assert.deepEqual([0, 999, 60_000, 3_661_000, -5].map(countdown), ['0:00:00', '0:00:01', '0:01:00', '1:01:01', '0:00:00']);
});

test('alerts fire once, never late, and only for switches that are on', () => {
  const on = (id, more = {}) => ({ ...kigali, alerts: { ...kigali.alerts, [id]: true }, ...more });
  const { at } = timesOn(kigali, { year: 2026, month: 12, day: 30 }).find(({ id }) => id === 'maghrib');
  const near = (ms) => new Date(+at + ms);
  assert.equal(alertsBetween(kigali, near(-1000), near(1000)).length, 0);
  assert.deepEqual(alertsBetween(on('maghrib'), near(-1000), near(0)).map(({ id }) => id), ['maghrib']);
  assert.equal(alertsBetween(on('maghrib'), near(0), near(30_000)).length, 0);
  assert.equal(alertsBetween(on('maghrib'), near(-3_600_000), near(3_600_000)).length, 0); // the phone slept
  assert.equal(alertsBetween(on('fajr'), near(-1000), near(1000)).length, 0);
  const noPlace = on('evening', { place: null, clock: { morning: '06:30', evening: '17:00' } });
  const five = new Date(2026, 11, 30, 17);
  assert.deepEqual(alertsBetween(noPlace, new Date(five - 1000), five).map(({ id, url }) => [id, url]), [['evening', '#/read/evening']]);
});

test('cities are found in Arabic, English and by country', () => {
  const first = (text) => searchCities(cities, text)[0];
  assert.equal(first('القاهره').country, 'EG');
  assert.equal(first('خرطوم').name, 'الخرطوم');
  assert.equal(first('kigali').zone, 'Africa/Kigali');
  assert.equal(first('وَدْ مدني').latin, 'Wad Medani');
  assert.ok(searchCities(cities, 'رواندا').every(({ country }) => country === 'RW'));
  assert.deepEqual(searchCities(cities, 'ا'), []);
  assert.deepEqual(searchCities(cities, 'zzzzzz'), []);
});

test('every city has a usable place, time zone and suggested method', () => {
  for (const zone of new Set(cities.map((entry) => entry.zone))) dayIn(zone, new Date());
  for (const { latin, name, lat, lon, country } of cities) {
    assert.ok(name && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && METHODS[suggestedMethod(country)], latin);
  }
});

test('a position gives the nearest city, and the phone\'s zone wins near a border', () => {
  assert.equal(nearestCity(cities, { lat: -1.944, lon: 30.062 }, 'Africa/Kigali').latin, 'Kigali');
  assert.equal(nearestCity(cities, { lat: -1.944, lon: 30.062 }, 'Asia/Tokyo').latin, 'Kigali');
  // Rubavu (Rwanda) and Goma (DR Congo) touch.
  const border = { lat: -1.69, lon: 29.24 };
  assert.equal(nearestCity(cities, border, 'Africa/Kigali').country, 'RW');
  assert.equal(nearestCity(cities, border, 'Africa/Lubumbashi').country, 'CD');
});

test('the qibla angle matches a separate great-circle calculation', () => {
  const rad = Math.PI / 180;
  for (const { place } of [cairo, kigali, setup('Khartoum', 'SD'), setup('London', 'GB'), setup('Jakarta', 'ID')]) {
    const [lat, lon, kLat, kLon] = [place.lat, place.lon, 21.4225241, 39.8261818].map((value) => value * rad);
    const angle = Math.atan2(Math.sin(kLon - lon) * Math.cos(kLat), Math.cos(lat) * Math.sin(kLat) - Math.sin(lat) * Math.cos(kLat) * Math.cos(kLon - lon)) / rad;
    assert.ok(Math.abs(turn(angle, qiblaFrom(place))) < 0.01, place.latin);
  }
});

test('magnetic declination matches NOAA\'s published test values', () => {
  // Year, km, latitude, longitude, declination: rows of WMM2025_TestValues.txt.
  for (const [year, km, lat, lon, expected] of [[2025, 48, 80, -96, -29.91], [2025, 54, 82, 87, 54.89], [2025, 65, 43, 93, 0.5], [2025, 51, -33, 109, -5.49]]) {
    assert.ok(Math.abs(declination(lat, lon, Date.UTC(year, 0, 1), km) - expected) < 0.006);
  }
});

test('Android and iPhone readings give the same heading, and others are refused', () => {
  const android = (alpha, more) => ({ absolute: true, alpha, beta: 2, gamma: 1, ...more });
  assert.equal(readSensor(android(270)).heading, 90);
  assert.equal(readSensor(android(270), 90).heading, 180);
  assert.equal(readSensor({ webkitCompassHeading: 90, webkitCompassAccuracy: 10, alpha: 33, beta: 0, gamma: 0 }).heading, 90);
  assert.equal(readSensor({ ...android(270), absolute: false }), null);
  assert.equal(readSensor({ absolute: true, alpha: null, beta: null, gamma: null }), null);
});

test('only a steady, trusted compass may move the arrow', () => {
  const feed = (headings, more) => headings.reduce((list, heading, i) => remember(list, { heading, accuracy: 10, tilt: 5, at: 1000 + i * 100, ...more }), []);
  const steady = Array(10).fill(80);
  const ask = (samples, now = 1950, more = {}) => judge(samples, now, { started: 0, confirmed: false, ...more });
  assert.equal(ask([], 100), 'waiting');
  assert.equal(ask([], 5000), 'none');
  assert.equal(ask(feed(steady)), 'ok');
  assert.equal(ask(feed(steady), 9000), 'still');
  assert.equal(ask(feed(steady, { tilt: 70 })), 'tilted');
  assert.equal(ask(feed(steady, { accuracy: -1 })), 'weak');
  assert.equal(ask(feed(steady, { accuracy: 45 })), 'weak');
  assert.equal(ask(feed(steady, { accuracy: null })), 'calibrate');
  assert.equal(ask(feed(steady, { accuracy: null }), 1950, { confirmed: true }), 'ok');
  assert.equal(ask(feed([80, 95, 78, 99, 80, 96, 79, 94, 81, 95])), 'weak');
  assert.equal(ask(feed([340, 350, 0, 10, 20, 30, 40, 50, 60, 70])), 'ok'); // a steady turn through north
});
