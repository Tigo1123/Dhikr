import { arabicDigits, categoryProgress } from '../state.js';
import { NAMES, PRAYERS, clockIn, countdown, nextPrayer, qiblaFrom, todayIn } from '../prayer.js';
import { SKY, skyAt } from '../sky.js';
import { el, heading, icon, meter, sheet } from '../dom.js';
import { alertsBlocked } from './alerts.js';

const QUICK = [
  ['c25', 'بعد الصلاة', 'i-arch'], ['sleep', 'النوم', 'i-moon'], ['c3', 'الاستيقاظ', 'i-sunrise'], ['c92', 'السفر', 'i-road'],
];
const shortClock = (zone, at) => clockIn(zone, at).replace(/[^٠-٩:]/g, '');

function moveBody(node, travelled) {
  const angle = Math.PI * travelled;
  node.style.left = `${50 + 50 * Math.cos(angle)}%`;
  node.style.top = `${100 - 100 * Math.sin(angle)}%`;
}

function nextUp({ prayer, now, locate, locating }, sky) {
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
  const body = sky.body && el('i', { class: `body-${sky.body}` }, sky.body === 'moon' && icon('crescent', 'crescent'));
  if (body) moveBody(body, sky.travelled);
  const today = todayIn(prayer, now).filter(({ id }) => PRAYERS.includes(id));
  return {
    node: el('a', { class: 'heaven', id: 'next-prayer', href: '#/times' },
      el('div', { class: 'arc' },
        el('div', { class: 'path', 'aria-hidden': 'true' }, body),
        el('div', { class: 'next' },
          el('span', {}, 'الصلاة القادمة'),
          el('strong', {}, `${NAMES[next.id]}${tomorrow ? ' غدًا' : ''} ${clockIn(place.zone, next.at)}`),
          el('span', {}, 'بعد ', left),
          el('small', {}, icon('i-pin'), place.name))),
      el('div', { class: 'ground' }, icon('skyline', 'skyline'),
        el('div', { class: 'strip' }, today.map(({ id, at }) => el('span', { class: at && +at === +next.at ? 'now' : undefined },
          el('small', {}, NAMES[id]), el('b', {}, at ? shortClock(place.zone, at) : '—')))))),
    tick(date) {
      left.textContent = arabicDigits(countdown(next.at - date));
      const later = skyAt(prayer, date);
      if (body && later.body === sky.body) moveBody(body, later.travelled);
      return date >= next.at || date < now || later.phase !== sky.phase || later.body !== sky.body;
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

function qiblaCard({ place }) {
  const angle = place && qiblaFrom(place);
  const needle = icon('needle', 'needle');
  if (place) needle.style.transform = `rotate(${angle}deg)`;
  return el('a', { class: 'card mini', href: '#/qibla' },
    el('span', { class: 'compass' }, needle), el('strong', {}, 'اتجاه القبلة'),
    el('small', {}, place ? `${arabicDigits(angle.toFixed(1)).replace('.', '٫')}° من الشمال` : 'حدّد موقعك أولًا'));
}

function tasbihCard({ state }) {
  const total = Object.entries(state.counts).reduce((sum, [key, count]) => (key.startsWith('tasbih/') ? sum + count : sum), 0);
  return el('a', { class: 'card mini', href: '#/read/tasbih' },
    el('span', { class: 'compass' }, icon('i-beads')), el('strong', {}, 'تسبيح'),
    el('small', {}, total ? arabicDigits(`مجموع اليوم ${total}`) : 'ابدأ العدّ'));
}

const iosHelp = () => sheet('ثبّت التطبيق', el('ol', { class: 'steps' },
  el('li', {}, 'افتح هذه الصفحة في متصفح Safari.'),
  el('li', {}, 'اضغط زر المشاركة.'),
  el('li', {}, 'اختر «إضافة إلى الشاشة الرئيسية».'),
  el('li', {}, 'اضغط «إضافة».')));

export default function home(context) {
  const { prayer, now, data } = context;
  const sky = skyAt(prayer, now);
  const { node, tick } = nextUp(context, sky);
  const blocked = alertsBlocked(prayer);
  const canInstall = context.canInstall || context.iosInstall;
  return {
    title: 'ذِكر',
    themeColor: SKY[sky.phase],
    tick,
    nodes: [
      el('header', { class: `hero sky-${sky.phase}${prayer.place ? '' : ' unplaced'}` },
        el('div', { class: 'corners' },
          el('a', { class: 'round', href: '#/settings' }, el('span', { class: 'disc' }, icon('i-gear')), 'الإعدادات'),
          heading('ذِكر'),
          el('a', { class: 'round', href: '#/alerts' }, el('span', { class: 'disc' }, icon('i-bell'), blocked && el('i', { class: 'dot' })), 'الإشعارات',
            blocked && el('span', { class: 'sr' }, '، متوقفة وتحتاج إلى إذن'))),
        node,
        !prayer.place && el('div', { class: 'ground' }, icon('skyline', 'skyline'))),
      el('div', { class: 'body' },
        el('div', { class: 'pair' }, tile(context, 'morning', 'i-sun'), tile(context, 'evening', 'i-moon')),
        el('div', { class: 'pair' }, qiblaCard(prayer), tasbihCard(context)),
        el('nav', { class: 'quick', 'aria-label': 'أذكار سريعة' }, QUICK
          .filter(([id]) => data.categories.some((category) => category.id === id))
          .map(([id, label, name]) => el('a', { href: `#/read/${id}` }, el('span', {}, icon(name)), label))),
        el('a', { class: 'button wide gold', href: '#/more' }, 'كل الأذكار والأدعية', icon('i-forward')),
        canInstall && el('button', { class: 'card install', id: 'install', type: 'button', onclick: context.canInstall ? context.install : iosHelp },
          icon('i-download'), el('span', {}, el('strong', {}, 'ثبّت التطبيق'), el('small', {}, 'يفتح من شاشتك الرئيسية ويعمل بلا إنترنت')))),
    ],
  };
}
