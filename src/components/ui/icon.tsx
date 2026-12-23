import {
  Brain, Calculator, Cpu, Download, CupSoda, LampDesk, Languages, Library, Mouse, Speaker, Tablet,
  BookOpen, Briefcase, Cake, ChefHat, FileSpreadsheet, GraduationCap, Headphones, Landmark,
  Megaphone, Monitor, Package, PenLine, PiggyBank, PlugZap, Scale, Shield, Sparkles, Sun,
  TrendingUp, Zap, type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  brain: Brain,
  calculator: Calculator,
  cpu: Cpu,
  download: Download,
  "cup-soda": CupSoda,
  "lamp-desk": LampDesk,
  languages: Languages,
  library: Library,
  mouse: Mouse,
  speaker: Speaker,
  tablet: Tablet,
  "book-open": BookOpen,
  briefcase: Briefcase,
  cake: Cake,
  "chef-hat": ChefHat,
  "file-spreadsheet": FileSpreadsheet,
  "graduation-cap": GraduationCap,
  headphones: Headphones,
  landmark: Landmark,
  megaphone: Megaphone,
  monitor: Monitor,
  package: Package,
  "pen-line": PenLine,
  "piggy-bank": PiggyBank,
  "plug-zap": PlugZap,
  scale: Scale,
  shield: Shield,
  sparkles: Sparkles,
  sun: Sun,
  "trending-up": TrendingUp,
  zap: Zap,
};

export const iconNames = Object.keys(icons);

export function Icon({ name, className, size }: { name: string; className?: string; size?: number }) {
  const C = icons[name] ?? Sparkles;
  return <C className={className} size={size} aria-hidden />;
}
