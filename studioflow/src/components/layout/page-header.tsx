import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
};

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl leading-tight font-bold tracking-tight text-balance sm:text-[26px]">
          {title}
        </h1>
        {subtitle && <p className="max-w-xl text-sm leading-snug text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
