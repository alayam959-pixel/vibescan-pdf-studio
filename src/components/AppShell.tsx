import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Home, LayoutGrid, ScanLine, Crown, Settings, Moon, Sun, Languages } from "lucide-react";
import { useApp } from "@/lib/app-state";
import { LANGS, type Lang } from "@/lib/i18n-dict";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function LangMenu() {
  const { lang, setLang } = useApp();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Language" className="flex h-10 items-center gap-1 rounded-full bg-card/80 px-3 text-sm font-semibold shadow-sm">
        <Languages className="size-4" /> {lang.toUpperCase()}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LANGS.map((l) => (
          <DropdownMenuItem key={l.code} onClick={() => setLang(l.code as Lang)} className={l.code === lang ? "font-bold text-primary" : ""}>
            {l.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, dark, setDark, pro } = useApp();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();

  useEffect(() => {
    if (path !== "/onboarding" && localStorage.getItem("vs_onboarded") !== "1") void navigate({ to: "/onboarding" });
  }, [path, navigate]);

  if (path === "/onboarding") return <>{children}</>;

  const nav = [
    { to: "/", icon: Home, label: t.home },
    { to: "/tools", icon: LayoutGrid, label: t.tools },
    { to: "/scan", icon: ScanLine, label: t.scan, fab: true },
    { to: "/pro", icon: Crown, label: t.pro },
    { to: "/settings", icon: Settings, label: t.settings },
  ] as const;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-background">
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-background/85 px-4 py-3 backdrop-blur-md">
        <Link to="/" className="flex min-w-0 flex-1 items-center gap-2">
          <img src="/app-icon-512.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-xl shadow-glow" />
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold leading-tight">VibeScan AI</p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">Pro PDF Scanner</p>
          </div>
          {pro && <span className="bg-gold shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black text-foreground">VIP</span>}
        </Link>
        <LangMenu />
        <button aria-label={t.dark} onClick={() => setDark(!dark)} className="flex size-10 items-center justify-center rounded-full bg-card/80 shadow-sm">
          {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </button>
      </header>
      <main className="flex-1 px-4 pb-32">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <ul className="grid grid-cols-5 items-end">
          {nav.map((n) => {
            const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
            const Icon = n.icon;
            return (
              <li key={n.to}>
                <Link to={n.to} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold">
                  {"fab" in n ? (
                    <span className="bg-hero -mt-7 flex size-14 items-center justify-center rounded-2xl text-primary-foreground shadow-glow ring-4 ring-background">
                      <Icon className="size-7" />
                    </span>
                  ) : (
                    <Icon className={`size-6 ${active ? "text-primary" : "text-muted-foreground"}`} />
                  )}
                  <span className={`max-w-full truncate ${active ? "text-primary" : "text-muted-foreground"}`}>{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
