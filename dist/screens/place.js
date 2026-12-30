import { countryName, loadCities, searchCities } from '../places.js';
import { el, icon, topBar } from '../dom.js';

let query = '';
let cities;
let failed = false;

export default function place({
  prayer, changePrayer, locate, locating, placeError, goBack, redraw, announce,
}) {
  if (!cities && !failed) {
    loadCities().then((list) => { cities = list; }, () => { failed = true; })
      .then(() => { if (location.hash === '#/place') redraw(); });
  }
  const results = el('ul', { class: 'card list' });
  const note = el('p', { class: 'muted', id: 'place-note' });
  const pick = ({ name, country, lat, lon, zone }) => {
    query = '';
    changePrayer({ place: { name, country, lat, lon, zone, gps: false } });
    goBack();
    announce(`تم اختيار ${name}`);
  };
  const search = () => {
    const found = cities ? searchCities(cities, query) : [];
    results.hidden = !found.length;
    results.replaceChildren(...found.map((city) => el('li', {}, el('button', { class: 'row', type: 'button', onclick: () => pick(city) },
      el('span', {}, city.name, city.name !== city.latin && el('bdi', { class: 'muted latin' }, city.latin)),
      el('small', {}, countryName(city.country))))));
    if (failed) note.textContent = 'تعذّر تحميل قائمة المدن. أعد فتح هذه الشاشة.';
    else if (query.trim().length < 2) note.textContent = 'اكتب حرفين على الأقل. تعمل القائمة بلا إنترنت.';
    else if (!cities) note.textContent = 'جارٍ تحميل المدن…';
    else note.textContent = found.length ? '' : 'لم نجد هذه المدينة. جرّب كتابتها بالإنجليزية أو اختر أقرب مدينة إليك.';
  };
  const input = el('input', {
    id: 'city', type: 'search', autocomplete: 'off', enterkeyhint: 'search', 'aria-describedby': 'place-note', oninput: () => { query = input.value; search(); },
  });
  input.value = query;
  search();
  failed = false;
  return {
    title: 'الموقع',
    nodes: [
      topBar('الموقع', goBack),
      el('div', { class: 'body' },
        prayer.place && el('p', { class: 'card pad' }, `الموقع الحالي: ${prayer.place.gps ? 'قرب ' : ''}${prayer.place.name}`),
        el('button', { id: 'locate', class: 'wide gold', type: 'button', disabled: locating, onclick: locate },
          icon('i-pin'), locating ? 'جارٍ تحديد الموقع…' : 'حدّد موقعي'),
        placeError && el('p', { class: 'card pad problem' }, placeError),
        el('p', { class: 'muted' }, 'سيطلب المتصفح إذنك أولًا. يبقى موقعك محفوظًا على هذا الجهاز، ولا يرسله التطبيق إلى أي مكان.'),
        el('label', { class: 'section', for: 'city' }, 'أو اختر مدينة'),
        input, note, results),
    ],
  };
}
