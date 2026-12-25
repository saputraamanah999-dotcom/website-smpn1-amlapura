import {
  Home, Building2, GraduationCap, Users, Newspaper, Image as ImageIcon, Info, BookOpen, PenTool, Landmark, Target, MessageSquare,
  Network, School, Handshake, ScrollText, Globe, Trophy, Calendar, Medal, Flag, Sparkles, Megaphone, MessageSquareWarning,
  ConciergeBell, HelpCircle, BookUser, FileSearch, Download, Link2, Radio, ClipboardList, Library, Upload, Video, FileText, Stamp,
  ShieldCheck, Search, Menu, X, ChevronDown, ChevronRight, ChevronLeft, ArrowRight, ArrowUpRight, ArrowLeft, Bell, LogOut, LayoutDashboard,
  Settings, Circle, Clock, MapPin, Phone, Mail, Send, CheckCircle2, AlertTriangle, AlertCircle, Lock, Eye, EyeOff, Plus, Pencil, Trash2,
  RefreshCw, Filter, ExternalLink, Copy, Share2, Star, Heart, User, UserPlus, UserCheck, BarChart3, Database, FolderOpen, ImagePlus,
  ListChecks, Layers, Palette, KeyRound, Activity, PanelLeft, MoreVertical, Save, Check, Loader2, PlayCircle, Quote, Hash, Tag, Inbox, FilePlus2, CalendarDays, SquarePen, MonitorSmartphone, Wifi, CircleHelp, Moon, Sun, Pause, Contrast, CircleDot, HandCoins, PackageOpen, CircleUserRound, BadgeCheck, LockOpen, PackageSearch,
} from 'lucide-react';
import BrandIcon from './BrandIcon';

/** Bungkus logo merek agar bisa dipakai di MAP di bawah (signature sama dgn lucide). */
const brand = (b: string) =>
  function BrandGlyph({ className = 'h-5 w-5' }: { className?: string }) {
    return <BrandIcon name={b} className={className} />;
  };

const MAP: Record<string, any> = {
  home: Home, building: Building2, 'graduation-cap': GraduationCap, users: Users, newspaper: Newspaper, image: ImageIcon, info: Info,
  'book-open': BookOpen, 'pen-tool': PenTool, landmark: Landmark, target: Target, 'message-square': MessageSquare, network: Network,
  school: School, handshake: Handshake, 'scroll-text': ScrollText, globe: Globe, trophy: Trophy, calendar: Calendar, medal: Medal,
  flag: Flag, sparkles: Sparkles, megaphone: Megaphone, 'message-square-warning': MessageSquareWarning, 'concierge-bell': ConciergeBell,
  'help-circle': HelpCircle, 'book-user': BookUser, 'file-search': FileSearch, download: Download, link: Link2, radio: Radio,
  'clipboard-list': ClipboardList, library: Library, upload: Upload, video: Video, 'file-text': FileText, stamp: Stamp,
  'shield-check': ShieldCheck, search: Search, menu: Menu, x: X, 'chevron-down': ChevronDown, 'chevron-right': ChevronRight,
  'chevron-left': ChevronLeft, 'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, 'arrow-left': ArrowLeft, bell: Bell,
  'log-out': LogOut, dashboard: LayoutDashboard, settings: Settings, clock: Clock, 'map-pin': MapPin, phone: Phone, mail: Mail,
  send: Send, check: CheckCircle2, warning: AlertTriangle, error: AlertCircle, lock: Lock, eye: Eye, 'eye-off': EyeOff, plus: Plus,
  pencil: Pencil, trash: Trash2, refresh: RefreshCw, filter: Filter, 'external-link': ExternalLink, copy: Copy, share: Share2,
  star: Star, heart: Heart, user: User, 'user-plus': UserPlus, 'user-check': UserCheck, chart: BarChart3, database: Database,
  folder: FolderOpen, 'image-plus': ImagePlus, list: ListChecks, layers: Layers, palette: Palette, key: KeyRound, activity: Activity,
  panel: PanelLeft, save: Save, loader: Loader2, play: PlayCircle, quote: Quote, hash: Hash, tag: Tag, inbox: Inbox,
  'file-plus': FilePlus2, 'calendar-days': CalendarDays, 'square-pen': SquarePen, monitor: MonitorSmartphone, wifi: Wifi, moon: Moon, sun: Sun, pause: Pause,
  contrast: Contrast, dot: CircleDot, 'hand-coins': HandCoins, 'package-open': PackageOpen, 'user-round': CircleUserRound,
  unlock: LockOpen, 'package-search': PackageSearch,
  // Logo merek asli (bukan ikon generik) untuk platform sosial
  instagram: brand('instagram'), facebook: brand('facebook'), youtube: brand('youtube'),
  tiktok: brand('tiktok'), whatsapp: brand('whatsapp'), twitter: brand('x'), telegram: brand('telegram'),
};

export default function Icon({ name, className = 'h-5 w-5', strokeWidth = 1.75 }: { name?: string | null; className?: string; strokeWidth?: number }) {
  const Cmp = (name && MAP[name]) || Circle;
  return <Cmp className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
