import { NAMES, PRAYERS } from '../prayer.js';
import { el, topBar } from '../dom.js';

const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
const permission = () => (supported() ? Notification.permission : 'none');
export const alertsBlocked = ({ alerts }) => Object.values(alerts).includes(true) && permission() !== 'granted';

let refused = false;

export default function alerts({
  prayer, changePrayer, goBack, redraw, announce,
}) {
  const set = async (id, on) => {
    refused = false;
    // Permission is asked only here, when a switch is turned on.
    if (on && permission() !== 'granted') {
      const answer = await Notification.requestPermission();
      if (answer !== 'granted') {
        refused = true;
        redraw();
        announce('لم يُسمح بالإشعارات');
        return;
      }
    }
    changePrayer({ alerts: { ...prayer.alerts, [id]: on } });
  };
  const toggle = (id, name, disabled) => el('label', { class: 'switch' }, el('span', {}, name),
    el('input', { id: `alert-${id}`, type: 'checkbox', role: 'switch', checked: prayer.alerts[id], disabled: disabled && !prayer.alerts[id], onchange: (event) => set(id, event.target.checked) }));
  const time = (id, name) => el('label', { class: 'switch' }, el('span', {}, `وقت ${name}`),
    el('input', { id: `clock-${id}`, type: 'time', required: true, value: prayer.clock[id], onchange: (event) => {
      if (event.target.value) changePrayer({ clock: { ...prayer.clock, [id]: event.target.value } });
    } }));
  const off = !supported();
  let problem;
  if (off) problem = 'هذا المتصفح لا يدعم الإشعارات هنا. على iPhone أضف التطبيق إلى الشاشة الرئيسية من زر المشاركة، ثم افتحه من هناك (iOS 16.4 أو أحدث).';
  else if (permission() === 'denied') problem = 'الإشعارات ممنوعة لهذا التطبيق، فلن يصل أي تنبيه. اسمح بها من إعدادات المتصفح أو الهاتف ثم عد إلى هنا.';
  else if (refused) problem = 'لم تسمح بالإشعارات، فلن يصل أي تنبيه. يمكنك المحاولة مرة أخرى.';
  else if (alertsBlocked(prayer)) problem = 'إذن الإشعارات متوقف، فلن يصل أي تنبيه. أطفئ أحد المفاتيح ثم شغّله لطلب الإذن من جديد.';
  return {
    title: 'الإشعارات',
    nodes: [
      topBar('الإشعارات', goBack),
      el('div', { class: 'body' },
        el('section', { class: 'card pad notice' },
          el('h2', {}, 'متى لا تصل التنبيهات؟'),
          el('p', {}, 'تصل التنبيهات ما دام التطبيق مفتوحًا أمامك فقط. لا تعتمد عليها وحدها لمعرفة وقت الصلاة.'),
          el('ul', {},
            el('li', {}, 'إذا أغلقت التطبيق فلن تصل.'),
            el('li', {}, 'إذا انتقلت إلى تطبيق آخر أو أُطفئت الشاشة فالغالب أنها لن تصل.'),
            el('li', {}, 'إذا كان الهاتف على وضع عدم الإزعاج فقد لا تراها أو تسمعها.'))),
        problem && el('p', { class: 'card pad problem', role: 'alert' }, problem),
        el('h2', { class: 'section' }, 'الصلوات (والتطبيق مفتوح)'),
        !prayer.place && el('a', { class: 'button wide plain', href: '#/place' }, 'حدّد موقعك أولًا لتنبيهات الصلاة'),
        el('ul', { class: 'card list' }, PRAYERS.map((id) => el('li', {}, toggle(id, NAMES[id], off || !prayer.place)))),
        el('h2', { class: 'section' }, 'الأذكار (والتطبيق مفتوح)'),
        el('ul', { class: 'card list' }, [['morning', 'أذكار الصباح'], ['evening', 'أذكار المساء']].flatMap(([id, name]) => [
          el('li', {}, toggle(id, name, off)), prayer.alerts[id] && el('li', {}, time(id, name))]).filter(Boolean)),
        el('p', { class: 'muted' }, 'وقت الأذكار بتوقيت هاتفك، واختياره لك.')),
    ],
  };
}
