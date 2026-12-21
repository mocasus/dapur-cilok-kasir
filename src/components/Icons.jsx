import {
  Crown,
  CupSoda,
  Flame,
  Layers,
  Package,
  PlusCircle,
  Soup,
  Sparkles,
  Tag,
  Utensils
} from 'lucide-react';
import { CATEGORY_META } from '../data/defaults';

export function CategoryIcon({ cat, size = 22, strokeWidth = 1.9 }) {
  const icon = CATEGORY_META[cat]?.icon || 'tag';
  const props = { size, strokeWidth, 'aria-hidden': true };
  switch (icon) {
    case 'flame':
      return <Flame {...props} />;
    case 'soup':
      return <Soup {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'utensils':
      return <Utensils {...props} />;
    case 'package':
      return <Package {...props} />;
    case 'plus-circle':
      return <PlusCircle {...props} />;
    case 'layers':
      return <Layers {...props} />;
    case 'cup':
      return <CupSoda {...props} />;
    case 'crown':
      return <Crown {...props} />;
    default:
      return <Tag {...props} />;
  }
}
