import { arabicDigits } from '../state.js';
import { qiblaFrom } from '../prayer.js';
import { distanceKm } from '../places.js';
import { judge, readSensor, remember, turn } from '../compass.js';
import { declination } from '../declination.js';
import { el, icon, topBar } from '../dom.js';

const KAABA = { lat: 21.4225241, lon: 39.8261818 }; // the point adhan uses
const SIDES = ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'];
const side = (angle) => SIDES[Math.round(angle / 45) % 8];

// The sensor keeps running across redraws and stops when the screen is left.
let session = null;
let refused = false;
function stop() {
  if (!session) return;
  removeEventListener(session.type, session.listen);
  clearInterval(session.timer);
  session = null;
}

async function start(redraw) {
  stop();
  refused = false;
  const Sensor = window.DeviceOrientationEvent;
  // iPhone asks for permission, and only allows asking during a tap.
  if (typeof Sensor?.requestPermission === 'function') {
    const answer = await Sensor.requestPermission().catch(() => 'denied');
    if (answer !== 'granted') { refused = true; redraw(); return; }
  }
  if (location.hash !== '#/qibla') return;
  const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  session = { type, samples: [], started: Date.now(), confirmed: false, paint: () => {} };
  session.listen = (event) => {
    const reading = readSensor(event, screen.orientation?.angle ?? window.orientation ?? 0);
    if (reading) session.samples = remember(session.samples, { ...reading, at: Date.now() });
    session.paint();
  };
  addEventListener(type, session.listen);
  session.timer = setInterval(() => session.paint(), 500);
  addEventListener('hashchange', () => { stop(); refused = false; }, { once: true });
  redraw();
}

function shape(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}
function dial(bearing) {
  const marks = Array.from({ length: 36 }, (_, i) => shape('path', { d: i % 9 ? 'M0-92v6' : 'M0-92v11', transform: `rotate(${i * 10})` }));
  const letters = [['ش', 0], ['ق', 90], ['ج', 180], ['غ', 270]].map(([letter, angle]) => shape('text', {
    x: 70 * Math.sin(angle * Math.PI / 180), y: -70 * Math.cos(angle * Math.PI / 180) + 5,
  }, letter));
  const pointer = shape('g', { transform: `rotate(${bearing})`, class: 'pointer' },
    shape('path', { d: 'M0-58l11 22H4v44h-8v-44h-7z' }));
  const turning = shape('g', { id: 'turning' }, shape('circle', { r: 94 }), ...marks, ...letters, pointer);
  const svg = shape('svg', { viewBox: '-110 -114 220 226', class: 'dial', role: 'img' }, turning,
    shape('path', { d: 'M0-97l7-13h-14z', class: 'top' }));
  return { svg, turning, letters };
}

const STATES = {
  waiting: 'جارٍ قراءة البوصلة…',
  none: 'لم نجد بوصلة في هذا الجهاز. استخدم الدرجة من الشمال أعلاه مع أي بوصلة أخرى.',
  still: 'توقفت قراءة البوصلة، فأوقفنا السهم. حرّك الهاتف قليلًا.',
  tilted: 'ضع الهاتف أفقيًا ليعمل السهم.',
  weak: 'قراءة البوصلة غير موثوقة الآن، فأوقفنا السهم. ابتعد عن المعادن والمغناطيس، وعاير البوصلة.',
  calibrate: 'هاتفك لا يخبرنا بدقة البوصلة. عايرها أولًا ثم اضغط الزر.',
  ok: 'أدر جسمك حتى يشير السهم إلى الأعلى.',
};

export default function qibla({ prayer, goBack, redraw }) {
  const title = 'اتجاه القبلة';
  const { place } = prayer;
  if (!place) {
    return { title, nodes: [topBar(title, goBack), el('div', { class: 'body' },
      el('p', { class: 'card pad' }, 'اتجاه القبلة يُحسب من موقعك.'),
      el('a', { class: 'button wide gold', href: '#/place' }, icon('i-pin'), 'حدّد الموقع أو اختر مدينة'))] };
  }
  const bearing = qiblaFrom(place);
  const { svg, turning, letters } = dial(bearing);
  const status = el('p', { id: 'compass-state', role: 'status' });
  const caption = el('p', { class: 'muted' });
  const help = el('div', { class: 'help' },
    el('strong', {}, 'معايرة البوصلة'),
    el('ol', {},
      el('li', {}, 'أبعد الهاتف عن المعادن والمغناطيس والغطاء المغناطيسي.'),
      el('li', {}, 'حرّك الهاتف في الهواء على شكل الرقم 8 بالإنجليزية عدة مرات.'),
      el('li', {}, 'ضع الهاتف أفقيًا وانتظر حتى يثبت.')));
  const confirm = el('button', { id: 'calibrated', class: 'gold', type: 'button', onclick: () => {
    if (session) { session.confirmed = true; session.paint(); }
  } }, 'تمّت المعايرة');
  const begin = el('button', { id: 'compass', class: 'wide gold', type: 'button', onclick: () => start(redraw) },
    session ? 'أعد تشغيل البوصلة' : 'استخدم البوصلة');

  let shown;
  const paint = () => {
    const state = session && judge(session.samples, Date.now(), session);
    const live = state === 'ok';
    // Without a trusted reading the dial is a still drawing with north at the top.
    const heading = live ? session.samples.at(-1).heading + declination(place.lat, place.lon, Date.now()) : 0;
    turning.setAttribute('transform', `rotate(${-heading})`);
    for (const letter of letters) letter.setAttribute('transform', `rotate(${heading} ${letter.getAttribute('x')} ${Number(letter.getAttribute('y')) - 5})`);
    const facing = live && Math.abs(turn(heading, bearing)) <= 5;
    svg.classList.toggle('facing', facing);
    const text = facing ? 'أنت متجه إلى القبلة تقريبًا.' : STATES[state] ?? (refused ? 'لم يُسمح باستخدام البوصلة. تبقى الدرجة من الشمال صحيحة، ويمكنك المحاولة مرة أخرى.' : '');
    if (text === shown) return;
    shown = text;
    status.textContent = text;
    status.hidden = !text;
    svg.setAttribute('aria-label', live ? 'سهم القبلة يتحرك مع الهاتف' : 'رسم ثابت لاتجاه القبلة، والشمال في الأعلى');
    caption.textContent = live ? 'السهم يتحرك مع هاتفك.' : 'رسم ثابت: الشمال في الأعلى، ولا يتحرك مع هاتفك.';
    help.hidden = !['weak', 'calibrate', 'still'].includes(state);
    confirm.hidden = state !== 'calibrate';
    begin.hidden = Boolean(session) && !['none', 'still'].includes(state);
  };
  if (session) session.paint = paint;
  paint();
  return {
    title,
    nodes: [
      topBar(title, goBack),
      el('div', { class: 'body' },
        el('section', { class: 'card pad qibla' },
          el('p', { class: 'degrees' }, arabicDigits(`${bearing.toFixed(1).replace('.', '٫')}°`)),
          el('p', {}, `من الشمال باتجاه عقارب الساعة، أي نحو ${side(bearing)}`),
          distanceKm(place, KAABA) < 15 && el('p', { class: 'problem' }, place.gps
            ? 'أنت قريب من الكعبة، فالدرجة هنا تقريبية. اتبع علامات القبلة في المكان.'
            : 'اخترت مدينة مكة لا موقعك بالضبط، فالدرجة هنا لا يُعتمد عليها. اتبع علامات القبلة في المكان.'),
          svg, caption, status, help, confirm, begin),
        el('div', { class: 'card list' }, el('a', { class: 'row', href: '#/place' }, icon('i-pin'),
          el('span', {}, place.gps ? `قرب ${place.name}` : place.name), el('small', {}, 'تغيير'), icon('i-forward'))),
        el('p', { class: 'muted' }, 'الدرجة من الشمال الحقيقي. سهم الهاتف مصحّح من الشمال المغناطيسي، أما البوصلة العادية فقد تختلف عنه بضع درجات. وبوصلة الهاتف تقريبية، فقارنها بمحراب مسجد قريب.')),
    ],
  };
}
