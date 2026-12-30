import { arabicDigits } from '../state.js';
import {
  METHODS, NAMES, PRAYERS, clockIn, countdown, dateIn, dayIn, methodOf, nextPrayer, sameClock, todayIn,
} from '../prayer.js';
import { el, icon, topBar } from '../dom.js';

const title = 'مواقيت الصلاة';

export default function times({ prayer, now, goBack }) {
  const { place } = prayer;
  if (!place) {
    return { title, nodes: [topBar(title, goBack), el('div', { class: 'body' },
      el('p', { class: 'card pad' }, 'مواقيت الصلاة تحتاج إلى موقعك.'),
      el('a', { class: 'button wide gold', href: '#/place' }, icon('i-pin'), 'حدّد الموقع أو اختر مدينة'))] };
  }
  const { zone } = place;
  const next = nextPrayer(prayer, now);
  const today = todayIn(prayer, now);
  const day = JSON.stringify(dayIn(zone, now));
  const left = el('strong', { id: 'countdown' }, next && arabicDigits(countdown(next.at - now)));
  const missing = today.some(({ at }) => !at);
  const changed = PRAYERS.filter((id) => prayer.minutes[id]);
  return {
    title,
    tick(date) {
      if (next) left.textContent = arabicDigits(countdown(next.at - date));
      return date < now || (next && date >= next.at) || JSON.stringify(dayIn(zone, date)) !== day;
    },
    nodes: [
      topBar(title, goBack),
      el('div', { class: 'body' },
        el('div', { class: 'card list' }, el('a', { class: 'row', href: '#/place' }, icon('i-pin'),
          el('span', {}, place.gps ? `قرب ${place.name}` : place.name), el('small', {}, 'تغيير'), icon('i-forward'))),
        next && el('section', { class: 'card pad upcoming' },
          el('p', {}, `الصلاة القادمة: ${NAMES[next.id]}${next.offset === 1 ? ' غدًا' : ''} ${clockIn(zone, next.at)}`),
          el('p', {}, 'بعد ', left)),
        el('h2', { class: 'section' }, dateIn(zone, now)),
        el('ul', { class: 'card list' }, today.map(({ id, at }) => {
          const current = next && at && +at === +next.at;
          return el('li', { class: current ? 'time now' : 'time', 'aria-current': current && 'true' },
            el('span', {}, NAMES[id]), current && el('small', {}, 'القادمة'),
            el('strong', {}, at ? clockIn(zone, at) : 'لا يمكن حسابه'));
        })),
        missing && el('p', { class: 'card pad' }, 'لا تغيب الشمس أو لا تشرق في هذا المكان اليوم كالمعتاد، فلا يمكن حساب بعض الأوقات. ارجع إلى مسجدك أو الجهة الرسمية في بلدك.'),
        !sameClock(zone, now) && el('p', { class: 'card pad' }, `الأوقات بتوقيت ${place.name}، وهو يختلف عن توقيت هاتفك.`),
        el('section', { class: 'card pad' },
          el('p', {}, `طريقة الحساب: ${METHODS[methodOf(prayer)]}${prayer.method === 'auto' ? ' (مقترحة لبلدك)' : ''}`),
          prayer.asr === 'hanafi' && el('p', {}, 'وقت العصر على المذهب الحنفي.'),
          changed.length > 0 && el('p', {}, `عدّلت بنفسك دقائق: ${changed.map((id) => NAMES[id]).join('، ')}.`),
          el('p', { class: 'muted' }, 'الأوقات محسوبة فلكيًا، وقد تختلف دقائق عن مسجدك.'),
          el('a', { class: 'button plain', href: '#/settings' }, 'تغيير طريقة الحساب'))),
    ],
  };
}
