import { arabicDigits } from '../state.js';
import { SIZES, THEMES } from '../settings.js';
import { el, topBar } from '../dom.js';

const THEME_NAMES = { auto: 'تلقائي', dark: 'داكن', light: 'فاتح' };

function choices(legend, name, options, current, onPick) {
  return el('fieldset', { class: 'card pad' }, el('legend', { class: 'sr' }, legend),
    el('p', { 'aria-hidden': 'true' }, el('strong', {}, legend)),
    el('div', { class: 'choices' }, options.map(([value, label]) => el('label', {},
      el('input', { type: 'radio', name, value, checked: value === current, onchange: () => onPick(value) }),
      el('span', {}, label)))));
}

const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);

export default function settings({ settings: current, changeSettings, goBack }) {
  return {
    title: 'الإعدادات',
    nodes: [
      topBar('الإعدادات', goBack),
      el('div', { class: 'body' },
        choices('المظهر', 'theme', THEMES.map((theme) => [theme, THEME_NAMES[theme]]),
          current.theme, (theme) => changeSettings({ theme })),
        choices('حجم النص', 'size', SIZES.map((size) => [size, arabicDigits(`${size}٪`)]),
          current.size, (size) => changeSettings({ size })),
        el('section', { class: 'card pad' },
          el('h2', { class: 'section' }, 'عن التطبيق'),
          el('p', {}, 'يُحفظ تقدّمك على هذا الجهاز فقط، ويبدأ العدّ من جديد كل يوم عند منتصف الليل.'),
          el('ul', {},
            el('li', {}, link('https://github.com/Osamayy/azkar-db', 'نصوص الأذكار: azkar-db')),
            el('li', {}, link('https://github.com/fawazahmed0/hadith-api', 'مراجعة الأحاديث: hadith-api')),
            el('li', {}, link('https://github.com/samt-qa/open-hadith-data', 'مراجعة الأحاديث: open-hadith-data (CC BY 4.0)')),
            el('li', {}, link('./fonts/OFL-noto-naskh-arabic.txt', 'خط Noto Naskh Arabic (OFL)')),
            el('li', {}, link('./fonts/OFL-amiri.txt', 'خط Amiri (OFL)'))))),
    ],
  };
}
