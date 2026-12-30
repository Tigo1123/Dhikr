// The city list, and finding a city by name or by position. Everything happens
// on the phone: the position is compared with this list and never sent.
let loading;
export function loadCities() {
  loading ??= fetch('./api/cities.json').then((response) => {
    if (!response.ok) throw new Error('Could not load cities');
    return response.json();
  }).then(readCities).catch((error) => { loading = undefined; throw error; });
  return loading;
}

const countryNames = new Intl.DisplayNames(['ar'], { type: 'region' });
export const countryName = (code) => { try { return countryNames.of(code); } catch { return ''; } };

export const plain = (text) => text.normalize('NFKD').replace(/[\p{M}ـ'’ʿ]/gu, '').toLowerCase()
  .replace(/[ىی]/g, 'ي').replace(/ة/g, 'ه').replace(/ک/g, 'ك').replace(/[\s-]+/g, ' ').trim();

export function readCities({ zones, cities }) {
  const countries = new Map();
  return cities.map(([latin, arabic, lat, lon, country, zone]) => {
    if (!countries.has(country)) countries.set(country, plain(countryName(country)));
    return {
      name: arabic || latin, latin, country, lat, lon, zone: zones[zone],
      keys: [plain(arabic || ''), plain(latin)], land: countries.get(country),
    };
  });
}

// Cities are stored largest first, so each group stays in that order.
export function searchCities(cities, text, limit = 30) {
  const wanted = plain(text);
  if (wanted.length < 2) return [];
  const bare = wanted.replace(/^ال/, '');
  const groups = [[], [], [], []];
  for (const city of cities) {
    const [arabic, latin] = city.keys;
    const short = arabic.replace(/^ال/, '');
    if (arabic === wanted || latin === wanted || short === bare) groups[0].push(city);
    else if (short.startsWith(bare) || latin.startsWith(wanted)) groups[1].push(city);
    else if (city.land.startsWith(wanted)) groups[2].push(city);
    else if (arabic.includes(wanted) || latin.includes(wanted)) groups[3].push(city);
  }
  return groups.flat().slice(0, limit);
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// The nearest city gives the name, country and time zone. Close to a border the
// nearest one may be on the other side, so a nearby city in the phone's own time
// zone is preferred.
export function nearestCity(cities, spot, phoneZone) {
  let nearest;
  let sameZone;
  for (const city of cities) {
    const km = distanceKm(city, spot);
    if (!nearest || km < nearest.km) nearest = { city, km };
    if (city.zone === phoneZone && km < 75 && (!sameZone || km < sameZone.km)) sameZone = { city, km };
  }
  return (sameZone ?? nearest).city;
}
