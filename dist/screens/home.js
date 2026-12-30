import { arabicDigits, categoryProgress } from '../state.js';
import { el, heading, icon, meter } from '../dom.js';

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
  return {
    title: 'ذِكر',
    nodes: [
      el('header', { class: 'hero' },
        el('a', { class: 'round', href: '#/settings' }, el('span', { class: 'disc' }, icon('i-gear')), 'الإعدادات'),
        heading('ذِكر'),
        el('p', {}, 'أذكار اليوم والليلة'),
        icon('mosque', 'mosque start'), icon('mosque', 'mosque end')),
      el('div', { class: 'body' },
        el('div', { class: 'pair' }, tile(context, 'morning', 'i-sun'), tile(context, 'evening', 'i-moon')),
        el('a', { class: 'button wide gold', href: '#/more' }, 'المزيد', icon('i-forward')),
        install),
    ],
  };
}
