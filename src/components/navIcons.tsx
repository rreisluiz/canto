import {
  Archive,
  Bell,
  BookOpenText,
  CalendarDays,
  ClipboardList,
  FileText,
  List,
  Settings,
  Table2,
  Users,
} from "lucide-react";
import { EpopeiaMark } from "@/components/Logo";

type NavIcon = React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Celebração wears the app's own symbol, in one color. */
const CelebrationIcon: NavIcon = ({ className }) => (
  <EpopeiaMark className={className} dots="fill-current" />
);

/**
 * The icon of each navigation item (`NavItem.key`). Here, not in lib/domain:
 * icons are UI, and a component can't be passed from a server layout to a
 * client component.
 */
export const navIcons: Record<string, NavIcon> = {
  home: List,
  saturday: List,
  celebrations: CelebrationIcon,
  calendar: CalendarDays,
  mySchedules: ClipboardList,
  announcements: Bell,
  diary: BookOpenText,
  sermon: FileText,
  schedules: Table2,
  songs: Archive,
  communication: Bell,
  people: Users,
  settings: Settings,
};
