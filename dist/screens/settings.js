import { arabicDigits } from '../state.js';
import { SIZES, THEMES } from '../settings.js';
import {
  ASR, MAX_MINUTES, METHODS, NAMES, PRAYERS, methodOf, suggestedMethod,
} from '../prayer.js';
import { countryName } from '../places.js';
import { choices, el, icon, topBar } from '../dom.js';

const THEME_NAMES = { auto: 'تلقائي', dark: 'داكن', light: 'فاتح' };

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);

function stepper(id, prayer, changePrayer) {
  const minutes = prayer.minutes[id];
  const set = (value) => changePrayer({ minutes: { ...prayer.minutes, [id]: value } });
  const text = minutes === 0 ? '٠' : arabicDigits(`${minutes > 0 ? '+' : '−'}${Math.abs(minutes)}`);
  return el('li', { class: 'stepper' }, el('span', { id: `name-${id}` }, NAMES[id]),
    el('button', { id: `less-${id}`, type: 'button', 'aria-label': `أنقص دقيقة من ${NAMES[id]}`, disabled: minutes <= -MAX_MINUTES, onclick: () => set(minutes - 1) }, '−'),
    el('output', { 'aria-labelledby': `name-${id}` }, el('bdi', { dir: 'ltr' }, text), el('span', { class: 'sr' }, ' دقيقة')),
    el('button', { id: `more-${id}`, type: 'button', 'aria-label': `زد دقيقة على ${NAMES[id]}`, disabled: minutes >= MAX_MINUTES, onclick: () => set(minutes + 1) }, '+'));
}

function prayerSettings(prayer, changePrayer) {
  const { place } = prayer;
  const suggested = METHODS[suggestedMethod(place?.country)];
  const method = el('select', { id: 'method', onchange: (event) => changePrayer({ method: event.target.value }) },
    el('option', { value: 'auto' }, place ? `المقترحة: ${suggested}` : 'المقترحة حسب البلد'),
    Object.entries(METHODS).map(([id, name]) => el('option', { value: id }, name)));
  method.value = prayer.method;
  const country = place && countryName(place.country);
  return [
    el('h2', { class: 'section', id: 'prayer-settings' }, 'مواقيت الصلاة'),
    el('div', { class: 'card list' }, el('a', { class: 'row', href: '#/place' }, icon('i-pin'),
      el('span', {}, place ? place.name : 'حدّد موقعي أو اختر مدينة'), icon('i-forward'))),
    el('section', { class: 'card pad' },
      el('label', { for: 'method' }, el('strong', {}, 'طريقة الحساب')), method,
      el('p', { id: 'method-used' }, place || prayer.method !== 'auto' ? `المستخدمة الآن: ${METHODS[methodOf(prayer)]}` : 'تُقترح طريقة بعد تحديد المدينة.'),
      place && el('p', { class: 'muted' }, `المقترحة${country ? ` لبلد «${country}»` : ''}: ${suggested}. الاقتراح ليس قرارًا رسميًا، فاتبع مسجدك أو الجهة الرسمية في بلدك.`)),
    choices('وقت العصر حسب المذهب', 'asr', Object.entries(ASR), prayer.asr, (asr) => changePrayer({ asr })),
    el('section', { class: 'card pad' },
      el('p', {}, el('strong', {}, 'تعديل الدقائق')),
      el('p', { class: 'muted' }, 'زد أو أنقص دقائق ليطابق الوقت مسجدك.'),
      el('ul', { class: 'steppers' }, PRAYERS.map((id) => stepper(id, prayer, changePrayer)))),
  ];
}

export default function settings({
  settings: current, changeSettings, prayer, changePrayer, goBack,
}) {
  return {
    title: 'الإعدادات',
    nodes: [
      topBar('الإعدادات', goBack),
      el('div', { class: 'body' },
        choices('المظهر', 'theme', THEMES.map((theme) => [theme, THEME_NAMES[theme]]),
          current.theme, (theme) => changeSettings({ theme })),
        choices('حجم النص', 'size', SIZES.map((size) => [size, arabicDigits(`${size}٪`)]),
          current.size, (size) => changeSettings({ size })),
        prayerSettings(prayer, changePrayer),
        el('section', { class: 'card pad' },
          el('h2', { class: 'section' }, 'عن التطبيق'),
          el('p', {}, 'يُحفظ تقدّمك على هذا الجهاز فقط، ويبدأ العدّ من جديد كل يوم عند منتصف الليل.'),
          el('p', {}, 'موقعك وإعداداتك محفوظة على هذا الجهاز فقط، ولا يرسلها التطبيق إلى أي مكان.'),
          el('ul', {},
            el('li', {}, link('https://github.com/batoulapps/adhan-js', 'حساب المواقيت والقبلة: adhan')),
            el('li', {}, link('./vendor/LICENSE-adhan.txt', 'رخصة adhan (MIT)')),
            el('li', {}, link('https://www.geonames.org', 'أسماء المدن ومواقعها: GeoNames (CC BY 4.0، بتعديل)')),
            el('li', {}, link('https://www.ncei.noaa.gov/products/world-magnetic-model', 'تصحيح البوصلة: NOAA WMM2025')),
            el('li', {}, link('https://github.com/Osamayy/azkar-db', 'نصوص الأذكار: azkar-db')),
            el('li', {}, link('https://github.com/fawazahmed0/hadith-api', 'مراجعة الأحاديث: hadith-api')),
            el('li', {}, link('https://github.com/samt-qa/open-hadith-data', 'مراجعة الأحاديث: open-hadith-data (CC BY 4.0)')),
            el('li', {}, link('./fonts/OFL-noto-naskh-arabic.txt', 'خط Noto Naskh Arabic (OFL)')),
            el('li', {}, link('./fonts/OFL-amiri.txt', 'خط Amiri (OFL)'))))),
    ],
  };
}
