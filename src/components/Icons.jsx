import {
  Beef,
  CakeSlice,
  Candy,
  Carrot,
  ChefHat,
  Cherry,
  Citrus,
  Coffee,
  Cookie,
  Croissant,
  Crown,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Flame,
  IceCreamCone,
  Layers,
  Milk,
  Package,
  Pizza,
  PlusCircle,
  Popcorn,
  Salad,
  Sandwich,
  Soup,
  Sparkles,
  Star,
  Tag,
  Utensils
} from 'lucide-react';
import { getCategoryMeta } from '../data/defaults';

const ICON_MAP = {
  flame: Flame,
  soup: Soup,
  sparkles: Sparkles,
  utensils: Utensils,
  package: Package,
  'plus-circle': PlusCircle,
  layers: Layers,
  cup: CupSoda,
  crown: Crown,
  tag: Tag,
  coffee: Coffee,
  'ice-cream': IceCreamCone,
  pizza: Pizza,
  beef: Beef,
  fish: Fish,
  egg: Egg,
  salad: Salad,
  sandwich: Sandwich,
  cookie: Cookie,
  cake: CakeSlice,
  popcorn: Popcorn,
  drumstick: Drumstick,
  carrot: Carrot,
  cherry: Cherry,
  citrus: Citrus,
  milk: Milk,
  croissant: Croissant,
  candy: Candy,
  'chef-hat': ChefHat,
  star: Star
};

export function CategoryIconById({ icon = 'tag', size = 22, strokeWidth = 1.9, className }) {
  const IconComp = ICON_MAP[icon] || Tag;
  return <IconComp size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

export function CategoryIcon({ cat, icon, categories, size = 22, strokeWidth = 1.9, className }) {
  const resolvedIcon = icon || getCategoryMeta(cat, categories).icon || 'tag';
  return (
    <CategoryIconById
      icon={resolvedIcon}
      size={size}
      strokeWidth={strokeWidth}
      className={className}
    />
  );
}
