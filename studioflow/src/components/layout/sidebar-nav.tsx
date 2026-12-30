"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CalendarPlus,
  Compass,
  BookOpen,
  BriefcaseBusiness,
  GraduationCap,
  ListChecks,
  AudioLines,
  UserRound,
  ContactRound,
  CreditCard,
  Presentation,
  Globe,
  LayoutDashboard,
  LoaderCircle,
  MapPinned,
  NotebookTabs,
  Settings,
  Ticket,
  Users,
} from "lucide-react";
import {
  canManagePersonnel,
  canManageAcademy,
  canManageWebsite,
  hasAbility,
  type StaffAccess,
  canManageMembers,
  canManagePlans,
  canManageSettings,
  canManageSpaces,
  canRenewPlans,
} from "@/lib/permissions/guards";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/modules/auth/types";
import { canManageDeliveries } from "@/modules/deliveries/domain";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
};

type NavGroup = {
  label?: string;
  items: NavItem[];
};

const adminGroups: NavGroup[] = [
  {
    items: [
      { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
    ],
  },
  {
    label: "Operación",
    items: [
      { href: "/admin/bookings", label: "Reservas", icon: NotebookTabs },
      { href: "/admin/grabaciones", label: "Grabaciones", icon: AudioLines },
      { href: "/admin/calendar", label: "Agenda", icon: CalendarDays },
      { href: "/admin/renewals", label: "Renovaciones", icon: CreditCard },
    ],
  },
  {
    label: "Estudio",
    items: [
      { href: "/admin/spaces", label: "Espacios", icon: MapPinned },
      { href: "/admin/plans", label: "Planes", icon: Ticket },
      { href: "/admin/members", label: "Miembros", icon: Users },
    ],
  },
  {
    label: "Formación",
    items: [
      { href: "/admin/formacion/cursos", label: "Cursos", icon: BookOpen },
      { href: "/admin/formacion/estudiantes", label: "Estudiantes", icon: GraduationCap },
      { href: "/admin/formacion/suscripciones", label: "Suscripciones", icon: CreditCard },
      { href: "/admin/formacion/correcciones", label: "Correcciones", icon: ListChecks },
      { href: "/admin/formacion/pasantias", label: "Pasantías", icon: BriefcaseBusiness },
      { href: "/admin/formacion/masterclasses", label: "Masterclasses", icon: Presentation },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/admin/personal", label: "Personal", icon: ContactRound },
      { href: "/admin/web", label: "Página web", icon: Globe },
      { href: "/admin/settings", label: "Configuración", icon: Settings },
    ],
  },
];

const studentGroups: NavGroup[] = [
  { items: [
    { href: "/estudiante", label: "Inicio", icon: LayoutDashboard, exact: true },
    { href: "/estudiante/cursos", label: "Mis cursos", icon: BookOpen },
    { href: "/estudiante/explorar", label: "Explorar cursos", icon: Compass },
    { href: "/estudiante/agenda", label: "Agenda", icon: CalendarDays },
    { href: "/estudiante/pasantias", label: "Pasantías", icon: BriefcaseBusiness },
    { href: "/estudiante/masterclasses", label: "Masterclasses", icon: Presentation },
    { href: "/estudiante/plan", label: "Mi plan", icon: CreditCard },
    { href: "/estudiante/perfil", label: "Mi perfil", icon: UserRound },
  ] },
];

const memberGroups: NavGroup[] = [
  {
    items: [
      { href: "/member", label: "Inicio", icon: LayoutDashboard, exact: true },
      { href: "/member/bookings/new", label: "Reservar", icon: CalendarPlus },
      { href: "/member/bookings", label: "Mis reservas", icon: CalendarDays },
      { href: "/member/plan", label: "Mi plan", icon: CreditCard },
      { href: "/member/profile", label: "Perfil", icon: Settings },
    ],
  },
];

const combinedGroups: NavGroup[] = [
  { ...memberGroups[0], label: "Creador" },
  { ...studentGroups[0], label: "Estudiante" },
];

function filterAdminItems(groups: NavGroup[], access: StaffAccess): NavGroup[] {
  const { role } = access;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.href.startsWith("/admin/formacion/")) return canManageAcademy(role);
        if (item.href === "/admin/members") return canManageMembers(access);
        if (item.href === "/admin/plans") return canManagePlans(access);
        if (item.href === "/admin/spaces") return canManageSpaces(access);
        if (item.href === "/admin") return hasAbility(access, "dashboard");
        if (item.href === "/admin/grabaciones") return canManageDeliveries(role);
        if (item.href === "/admin/calendar") return hasAbility(access, "agenda");
        if (item.href === "/admin/personal") return canManagePersonnel(role);
        if (item.href === "/admin/web") return canManageWebsite(role);
        if (item.href === "/admin/renewals") return canRenewPlans(access);
        if (item.href === "/admin/settings") return canManageSettings(role);
        return item.href === "/admin/bookings";
      }),
    }))
    .filter((group) => group.items.length > 0);
}

function isActive(pathname: string, href: string, exact?: boolean): boolean {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(href + "/");
}

export type NavAccess = {
  role: AppRole;
  dualAccess?: boolean;
  permissions?: readonly string[] | null;
};

type SidebarNavProps = NavAccess & {
  onNavigate?: () => void;
  compact?: boolean;
};

function NavIcon({ item }: { item: NavItem }) {
  const { pending } = useLinkStatus();
  const Icon = pending ? LoaderCircle : item.icon;
  return (
    <span className="flex justify-center" aria-hidden="true">
      <Icon className={cn("size-[18px] shrink-0", pending && "motion-safe:animate-spin")} />
    </span>
  );
}

export function SidebarNav({ role, dualAccess, permissions, onNavigate, compact }: SidebarNavProps) {
  const pathname = usePathname() ?? "";
  const groups = dualAccess && (role === "student" || role === "member") ? combinedGroups
    : role === "student" ? studentGroups
    : role === "member" ? memberGroups : filterAdminItems(adminGroups, { role, permissions });
  const activeItem = groups
    .flatMap((group) => group.items)
    .filter((item) => isActive(pathname, item.href, item.exact))
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <nav aria-label="Principal" className={compact ? "space-y-2" : "space-y-4"}>
      {groups.map((group) => (
        <div key={group.label ?? "main"} className="space-y-0.5" role={group.label ? "group" : undefined} aria-label={group.label}>
          {group.label && !compact && (
            <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground" aria-hidden="true">
              {group.label}
            </p>
          )}
          {group.items.map((item) => {
            const active = item === activeItem;
            // Both pages display external images entered by staff and need their own document policy.
            const NavLink = item.href === "/admin/web" || item.href === "/member/bookings/new" ? "a" : Link;
            return (
              <NavLink
                key={item.href}
                href={item.href}
                {...(NavLink === Link ? { onNavigate, prefetch: false } : {})}
                title={compact ? groups === combinedGroups ? group.label + " · " + item.label : item.label : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors lg:min-h-10",
                  compact && "justify-center",
                  active
                    ? "bg-card font-semibold text-primary shadow-xs ring-1 ring-primary/15"
                    : "text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                {NavLink === Link ? <NavIcon item={item} /> : <item.icon className="size-[18px] shrink-0" aria-hidden />}
                <span className={compact ? "sr-only" : undefined}>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
