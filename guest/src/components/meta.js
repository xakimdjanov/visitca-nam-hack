import {
  Bank, Mosque, Tree, Storefront, HandPalm, Columns, BowlFood, Mountains, TreePalm, Confetti, Flag, Compass,
  MaskHappy, UsersThree, Camera, PersonSimpleWalk, Tent, Leaf, Plant, Flower, MusicNotes, Trophy, MapPin, Basket,
} from '@phosphor-icons/react';

/** Module colors are only for icon tiles, pins, stamps and progress (design.md §3.1). */
export const MODULES = {
  place: { color: 'var(--module-place)', bg: 'var(--module-place-bg)', text: 'text-module-place', tile: 'bg-module-place', icon: MapPin },
  festival: { color: 'var(--module-festival)', bg: 'var(--module-festival-bg)', text: 'text-module-festival', tile: 'bg-module-festival', icon: Confetti },
  quest: { color: 'var(--module-quest)', bg: 'var(--module-quest-bg)', text: 'text-module-quest', tile: 'bg-module-quest', icon: Flag },
  experience: { color: 'var(--module-experience)', bg: 'var(--module-experience-bg)', text: 'text-module-experience', tile: 'bg-module-experience', icon: Compass },
  nature: { color: 'var(--module-nature)', bg: 'var(--module-nature-bg)', text: 'text-module-nature', tile: 'bg-module-nature', icon: Mountains },
  passport: { color: 'var(--module-passport)', bg: 'var(--module-passport-bg)', text: 'text-module-passport', tile: 'bg-module-passport', icon: Trophy },
};

/** Category -> icon (design.md §3.6). */
export const CATEGORY_ICONS = {
  history: Bank,
  religion: Mosque,
  park: Tree,
  market: Storefront,
  craft: HandPalm,
  museum: Columns,
  gastronomy: BowlFood,
  nature: Mountains,
  leisure: TreePalm,
  culture: MaskHappy,
  family: UsersThree,
  photo: Camera,
  city_walk: PersonSimpleWalk,
  mountain: Mountains,
  picnic: Basket,
  eco: Leaf,
  agro: Plant,
  trekking: Tent,
  flowers: Flower,
  food: BowlFood,
  music: MusicNotes,
  sport: Trophy,
  festival: Confetti,
  other: Confetti,
};

export const moduleOf = (type) => MODULES[type] || MODULES.place;
export const iconFor = (item) => CATEGORY_ICONS[item?.category || item?.theme] || moduleOf(item?.type).icon;

/** Guest route of a catalog card. */
export function hrefOf(item) {
  if (!item) return '/';
  switch (item.type || item.catalogType) {
    case 'festival': return `/festivals/${item.slug || item.id}`;
    case 'experience': return `/experiences/${item.slug || item.id}`;
    case 'nature': return `/nature/${item.slug || item.id}`;
    case 'quest': return `/quests/${item.id}`;
    default: return `/places/${item.slug || item.id}`;
  }
}

export const PLACE_CATEGORIES = ['history', 'religion', 'museum', 'park', 'market', 'craft', 'gastronomy', 'accommodation', 'nature', 'leisure'];
export const EXPERIENCE_CATEGORIES = ['gastronomy', 'craft', 'culture', 'family', 'photo', 'city_walk'];
export const NATURE_CATEGORIES = ['mountain', 'picnic', 'eco', 'agro', 'family', 'trekking'];
export const FESTIVAL_CATEGORIES = ['flowers', 'food', 'music', 'craft', 'culture', 'sport', 'other'];
export const QUEST_THEMES = ['history', 'food', 'park', 'festival', 'family'];
export const CATEGORIES_BY_TYPE = {
  place: PLACE_CATEGORIES, experience: EXPERIENCE_CATEGORIES, nature: NATURE_CATEGORIES, festival: FESTIVAL_CATEGORIES,
};

/** External map apps for "Yo‘l ko‘rsatish" (G-08): Yandex link comes from the API (mapLinks). */
export function directionLinks(item) {
  const c = item?.coords;
  if (!c) return [];
  const to = `${c.lat},${c.lng}`;
  return [
    item.mapLinks?.yandexRoute && { key: 'yandex', href: item.mapLinks.yandexRoute },
    { key: 'google', href: `https://www.google.com/maps/dir/?api=1&destination=${to}` },
    { key: 'apple', href: `https://maps.apple.com/?daddr=${to}` },
  ].filter(Boolean);
}
