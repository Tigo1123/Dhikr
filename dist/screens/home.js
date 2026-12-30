import { arabicDigits, categoryProgress } from '../state.js';
import { NAMES, clockIn, countdown, nextPrayer } from '../prayer.js';
import { el, heading, icon, meter } from '../dom.js';
import { alertsBlocked } from './alerts.js';

function nextUp({ prayer, now, locate, locating }) {
  const { place } = prayer;
  if (!place) {
    return { node: el('div', { class: 'next' },
      el('p', {}, 'مواقيت الصلاة تحتاج إلى موقعك'),
      el('button', { id: 'locate', class: 'gold', type: 'button', disabled: locating, onclick: locate },
        icon('i-pin'), locating ? 'جارٍ تحديد الموقع…' : 'حدّد موقعي'),
      el('a', { class: 'button ghost', href: '#/place' }, 'اختر مدينة')) };
  }
  const next = nextPrayer(prayer, now);
  if (!next) {
    return { node: el('a', { class: 'next', href: '#/times' },
      el('p', {}, `تعذّر حساب مواقيت الصلاة في ${place.name}`)) };
  }
  const left = el('span', { id: 'countdown' }, arabicDigits(countdown(next.at - now)));
  const tomorrow = next.id === 'fajr' && next.offset === 1;
  return {
    node: el('a', { class: 'next', href: '#/times' },
      el('span', {}, 'الصلاة القادمة'),
      el('strong', {}, `${NAMES[next.id]}${tomorrow ? ' غدًا' : ''} ${clockIn(place.zone, next.at)}`),
      el('span', {}, 'بعد ', left),
      el('small', {}, icon('i-pin'), place.name)),
    tick(date) {
      left.textContent = arabicDigits(countdown(next.at - date));
      return date >= next.at || date < now;
    },
  };
}

function tile({ data, state }, id, iconName) {
  const category = data.categories.find((entry) => entry.id === id);
  const progress = categoryProgress(state, category);
  const text = progress.done === progress.total ? 'اكتملت اليوم' : `اكتمل ${progress.done} من ${progress.total}`;
  return el('a', { class: `tile ${id}`, href: `#/read/${id}` },
    icon(iconName), el('strong', {}, category.title), el('small', {}, arabicDigits(text)), meter(progress));
}

export default function home(context) {
  const install = context.canInstall && el('button',
    { class: 'wide plain', type: 'button', onclick: context.install }, 'ثبّت التطبيق');
  const { node, tick } = nextUp(context);
  const blocked = alertsBlocked(context.prayer);
  return {
    title: 'ذِكر',
    tick,
    nodes: [
      el('header', { class: 'hero' },
        el('div', { class: 'corners' },
          el('a', { class: 'round', href: '#/settings' }, el('span', { class: 'disc' }, icon('i-gear')), 'الإعدادات'),
          el('a', { class: 'round', href: '#/alerts' }, el('span', { class: 'disc' }, icon('i-bell'), blocked && el('i', { class: 'dot' })), 'الإشعارات',
            blocked && el('span', { class: 'sr' }, '، متوقفة وتحتاج إلى إذن'))),
        heading('ذِكر'),
        node,
        icon('mosque', 'mosque start'), icon('mosque', 'mosque end')),
      el('div', { class: 'body' },
        el('div', { class: 'pair' }, tile(context, 'morning', 'i-sun'), tile(context, 'evening', 'i-moon')),
        el('div', { class: 'card list' },
          el('a', { class: 'row', href: '#/qibla' }, icon('i-kaaba'), el('span', {}, 'اتجاه القبلة'), icon('i-forward'))),
        el('a', { class: 'button wide gold', href: '#/more' }, 'المزيد', icon('i-forward')),
        install),
    ],
  };
}
