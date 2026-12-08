import {
  Activity,
  Blocks,
  ChartNoAxesCombined,
  Cpu,
  FileText,
  FolderOpen,
  History,
  Library,
  MessageSquare,
  Plug,
  Settings2,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  available: boolean;
}

export const navigationGroups: { label: string; items: NavigationItem[] }[] = [
  {
    label: "محیط کاری",
    items: [
      { label: "چت جدید", href: "/chat", icon: MessageSquare, available: true },
      {
        label: "پروژه‌های محلی",
        href: "/projects",
        icon: FolderOpen,
        available: true,
      },
      { label: "گفتگوها", href: "/chats", icon: History, available: true },
      {
        label: "کتابخانه پرامپت",
        href: "/prompts",
        icon: Library,
        available: true,
      },
    ],
  },
  {
    label: "درگاه هوش مصنوعی",
    items: [
      { label: "نمای کلی", href: "/gateway", icon: Activity, available: true },
      {
        label: "ارائه‌دهندگان",
        href: "/gateway/providers",
        icon: Plug,
        available: true,
      },
      { label: "مدل‌ها", href: "/gateway/models", icon: Cpu, available: true },
      {
        label: "کامبوها",
        href: "/gateway/combos",
        icon: Blocks,
        available: true,
      },
    ],
  },
  {
    label: "آمار و پایش",
    items: [
      {
        label: "تحلیل مصرف",
        href: "/analytics",
        icon: ChartNoAxesCombined,
        available: true,
      },
      {
        label: "گزارش درخواست‌ها",
        href: "/logs",
        icon: FileText,
        available: true,
      },
    ],
  },
];

export const settingsItem: NavigationItem = {
  label: "تنظیمات",
  href: "/settings",
  icon: Settings2,
  available: true,
};
