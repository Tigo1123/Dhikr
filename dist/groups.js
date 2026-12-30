// Groups for the المزيد screen. A test checks that every category is in exactly one group.
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `c${from + i}`);
export const GROUPS = [
  { id: 'day', title: 'اليوم والليلة', icon: 'i-sun', items: ['tasbih', 'morning', 'evening', 'c3', 'sleep', 'c27', 'c28', 'c29', 'c120'] },
  { id: 'prayer', title: 'الوضوء والصلاة', icon: 'i-arch', items: ['c9', 'c10', ...range(13, 25), 'c30', 'c31', 'c39'] },
  { id: 'home', title: 'البيت واللباس', icon: 'i-home', items: ['c11', 'c12', ...range(4, 8)] },
  { id: 'food', title: 'الطعام والصيام', icon: 'i-bowl', items: range(64, 71) },
  { id: 'travel', title: 'السفر والركوب', icon: 'i-road', items: range(91, 101) },
  { id: 'relief', title: 'الهم والخوف والوسوسة', icon: 'i-shield', items: [...range(32, 38), 'c40', 'c42', 'c43', 'c84', 'c88', 'c90', 'c115', 'c116', 'c118'] },
  { id: 'forgive', title: 'الاستغفار والمجالس', icon: 'i-beads', items: ['c119', 'c41', 'c80', 'c81'] },
  { id: 'illness', title: 'المرض والجنائز', icon: 'i-heart', items: ['c114', ...range(46, 56)] },
  { id: 'people', title: 'الأسرة والناس', icon: 'i-people', items: ['c103', 'c44', 'c45', ...range(73, 79), 'c82', 'c83', ...range(85, 87), 'c89', 'c102', 'c106', 'c112', 'c113'] },
  { id: 'weather', title: 'المطر والطبيعة', icon: 'i-rain', items: [...range(57, 63), 'c72', 'c104', 'c105'] },
  { id: 'hajj', title: 'الحج والعمرة', icon: 'i-kaaba', items: [...range(107, 111), 'c117'] },
];

// Lets a search match with or without diacritics, hamza forms and ة/ه.
export const plain = (text) => text.normalize('NFKD').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

export function searchCategories(data, query) {
  const wanted = plain(query);
  if (!wanted) return [];
  const texts = new Map(data.items.map((item) => [item.id, item.text]));
  const inTitle = data.categories.filter(({ title }) => plain(title).includes(wanted));
  if (wanted.length < 3) return inTitle;
  const inText = data.categories.filter((category) => !inTitle.includes(category)
    && category.items.some(({ id }) => plain(texts.get(id) ?? '').includes(wanted)));
  return [...inTitle, ...inText];
}
