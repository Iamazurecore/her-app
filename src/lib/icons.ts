import {
  Apple, Bath, Bed, Bike, BookOpen, Brain, Cake, Church, Coffee, Droplet, Dumbbell, Flower2, Footprints, Gem,
  Heart, HandHeart, Leaf, Moon, Music, Palette, PenLine, PiggyBank, Pill, Plane, Salad, ShoppingBag, Shirt,
  Smile, Sparkles, Star, Sun, Utensils, Wallet, House, Camera, Gift, CircleCheck, Target, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  heart: Heart, check: CircleCheck, target: Target, droplet: Droplet, book: BookOpen, church: Church, dumbbell: Dumbbell,
  footprints: Footprints, bike: Bike, moon: Moon, sun: Sun, bed: Bed, bath: Bath, flower: Flower2, leaf: Leaf,
  salad: Salad, apple: Apple, utensils: Utensils, coffee: Coffee, pill: Pill, pen: PenLine, brain: Brain,
  music: Music, palette: Palette, camera: Camera, wallet: Wallet, piggy: PiggyBank, bag: ShoppingBag,
  shirt: Shirt, house: House, smile: Smile, sparkles: Sparkles, star: Star, gem: Gem, cake: Cake, plane: Plane, gift: Gift, care: HandHeart,
};
export const iconFor = (k?: string): LucideIcon => (k && ICONS[k]) || CircleCheck;

export const CATEGORIES = ['Self-care', 'Health', 'Faith', 'Fitness', 'Beauty', 'Mind', 'Home', 'Money', 'Food', 'Growth', 'Other'];

export const TASK_COLORS = ['#FF69B4', '#F497BD', '#E8578A', '#C2185B', '#FF8FA3', '#D8A7CA', '#F6B8A0', '#9DBF9E'];

/** One-tap starters for an empty app (nothing is created until she taps one). */
export const STARTERS = [
  { title: 'Drink a glass of water', icon: 'droplet', category: 'Health', time: '21:00' },
  { title: 'Read the Bible', icon: 'church', category: 'Faith', time: '07:30' },
  { title: 'Skincare routine', icon: 'flower', category: 'Beauty', time: '22:00' },
  { title: 'Journal before sleep', icon: 'pen', category: 'Mind', time: '22:30' },
  { title: 'Move my body', icon: 'dumbbell', category: 'Fitness' },
  { title: 'Take my vitamins', icon: 'pill', category: 'Health', time: '08:00' },
];

export const REWARD_KINDS = ['Treat', 'Self-care', 'Shopping', 'Experience', 'Food', 'Rest', 'Other'];
