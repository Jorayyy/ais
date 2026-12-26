"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BedDouble,
  ChartColumn,
  ClipboardList,
  Clock,
  Globe,
  Hotel,
  LayoutDashboard,
  Package,
  Search,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

const GROUPS: { label: string; items: { href: string; label: string; icon: LucideIcon }[] }[] = [
  {
    label: "General",
    items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard }],
  },
  {
    label: "Manage",
    items: [
      { href: "/admin/rooms", label: "Rooms & types", icon: BedDouble },
      { href: "/admin/rates", label: "Rate plans", icon: Tags },
      { href: "/admin/products", label: "Products", icon: Package },
      { href: "/admin/staff", label: "Staff", icon: Users },
      { href: "/admin/hotel", label: "Hotel details", icon: Hotel },
      { href: "/admin/website", label: "Website", icon: Globe },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/admin/reports", label: "Reports", icon: ChartColumn },
      { href: "/admin/shifts", label: "Shifts", icon: Clock },
      { href: "/admin/guests", label: "Guests", icon: Search },
      { href: "/admin/audit", label: "Audit & voids", icon: ClipboardList },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({ variant }: { variant: "side" | "top" }) {
  const pathname = usePathname();

  if (variant === "top") {
    const items = GROUPS.flatMap((group) => group.items);
    return (
      <nav aria-label="Admin">
        <ul className="flex flex-wrap gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cream-50 ${
                    active
                      ? "bg-brass-400 text-navy-950"
                      : "text-cream-100/90 hover:bg-cream-50/10 hover:text-cream-50"
                  }`}
                >
                  <Icon
                    size={16}
                    aria-hidden="true"
                    className={active ? "text-navy-950" : "text-cream-100/70"}
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 pb-1.5 text-xs font-semibold tracking-[0.18em] text-cream-100/70 uppercase">
            {group.label}
          </p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cream-50 ${
                      active
                        ? "bg-brass-400 text-navy-950"
                        : "text-cream-100/90 hover:bg-cream-50/10 hover:text-cream-50"
                    }`}
                  >
                    <Icon
                      size={17}
                      aria-hidden="true"
                      className={active ? "text-navy-950" : "text-cream-100/70"}
                    />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
