import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ArrowLeft, ScanLine, FileText, Combine, PenLine, Crown, IdCard, QrCode } from "lucide-react";
import { useApp } from "@/lib/app-state";

export function PageTitle({ title, sub, color }: { title: string; sub?: string; color?: string }) {
  return (
    <div className="mb-4 flex items-center gap-3 pt-1">
      <Link to="/tools" aria-label="Back" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card shadow-sm">
        <ArrowLeft className="size-5 rtl:rotate-180" />
      </Link>
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-extrabold" style={color ? { color } : undefined}>{title}</h1>
        {sub && <p className="truncate text-sm text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

export function useTools() {
  const { t } = useApp();
  return [
    { to: "/scan", icon: ScanLine, title: t.scan, desc: t.scanDesc, color: "bg-tool-scan" },
    { to: "/ocr", icon: FileText, title: t.ocr, desc: t.ocrDesc, color: "bg-tool-ocr" },
    { to: "/pdf-tools", icon: Combine, title: t.mergeSplit, desc: t.mergeDesc, color: "bg-tool-merge" },
    { to: "/sign", icon: PenLine, title: t.sign, desc: t.signDesc, color: "bg-tool-sign" },
    { to: "/id-card", icon: IdCard, title: t.idCard, desc: t.idDesc, color: "bg-tool-id" },
    { to: "/qr", icon: QrCode, title: t.qr, desc: t.qrDesc, color: "bg-tool-qr" },
    { to: "/pro", icon: Crown, title: t.pro, desc: t.proDesc, color: "bg-gold" },
  ] as const;
}

export function ToolGrid({ limit }: { limit?: number }) {
  const tools = useTools().slice(0, limit ?? 99);
  return (
    <div className="grid grid-cols-2 gap-3">
      {tools.map((x) => {
        const Icon = x.icon;
        return (
          <Link key={x.to} to={x.to} className={`${x.color} group relative overflow-hidden rounded-3xl p-4 text-on-tool shadow-lg transition-transform active:scale-95`}>
            <span className="absolute -end-6 -top-6 size-20 rounded-full bg-on-tool/15" />
            <Icon className="mb-6 size-8" />
            <p className="text-base font-extrabold leading-tight">{x.title}</p>
            <p className="mt-0.5 text-xs opacity-90">{x.desc}</p>
          </Link>
        );
      })}
    </div>
  );
}

export function Btn({ children, onClick, tone = "primary", disabled, className = "" }: { children: ReactNode; onClick?: () => void; tone?: "primary" | "soft" | "gold"; disabled?: boolean; className?: string }) {
  const tones = { primary: "bg-hero text-primary-foreground shadow-glow", soft: "bg-secondary text-secondary-foreground", gold: "bg-gold text-foreground shadow-lg" };
  return (
    <button disabled={disabled} onClick={onClick} className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-transform active:scale-95 disabled:opacity-50 ${tones[tone]} ${className}`}>
      {children}
    </button>
  );
}

export function FilePick({ accept, multiple, capture, onFiles, children, className = "" }: { accept: string; multiple?: boolean; capture?: boolean; onFiles: (f: File[]) => void; children: ReactNode; className?: string }) {
  return (
    <label className={`inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold transition-transform active:scale-95 ${className}`}>
      {children}
      <input type="file" className="sr-only" accept={accept} multiple={multiple} {...(capture ? { capture: "environment" as const } : {})}
        onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) onFiles(f); }} />
    </label>
  );
}

export const metaHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} · VibeScan AI` }, { name: "description", content: description },
    { property: "og:title", content: `${title} · VibeScan AI` }, { property: "og:description", content: description },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ],
});
