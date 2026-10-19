import {
  CalendarCheck,
  CalendarDays,
  Camera,
  ClipboardList,
  House,
  ListOrdered,
  Megaphone,
  MicVocal,
  Music,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";

/**
 * The icon of each navigation item (`NavItem.key`), shared by the navbar and
 * the bottom nav. Here, not in lib/domain: icons are UI, and a component
 * can't be passed from a server layout to a client component.
 */
export const navIcons: Record<string, LucideIcon> = {
  home: House,
  celebrations: Music,
  calendar: CalendarDays,
  mySchedules: ClipboardList,
  program: ListOrdered,
  schedules: CalendarCheck,
  people: Users,
  worship: MicVocal,
  media: Camera,
  settings: Settings,
  announcements: Megaphone,
};
