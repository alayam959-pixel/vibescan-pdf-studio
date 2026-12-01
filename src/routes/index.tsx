import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { get, set } from "idb-keyval";
import {
  Camera,
  FileText,
  ScanText,
  PenTool,
  Layers,
  QrCode,
  CreditCard,
  Crown,
  Download,
  Trash2,
  ShieldCheck,
} from "lucide-react";
import { TRANSLATIONS, type LangCode } from "../lib/vibescan-i18n";
import {
  VibeScanModals,
  type ModalType,
  type SavedDocItem,
} from "../components/VibeScanModals";

export const Route = createFileRoute("/")({
  component: VibeScanApp,
});

function VibeScanApp() {
  const [lang, setLang] = useState<LangCode>("ar");
  const [isPro, setIsPro] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [docs, setDocs] = useState<SavedDocItem[]>([]);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    get("vibescan_docs").then((saved) => {
      if (Array.isArray(saved)) setDocs(saved);
    });
    get("vibescan_pro").then((proFlag) => {
      if (proFlag === true) setIsPro(true);
    });
  }, []);

  const handleSaveDoc = async (newDoc: SavedDocItem) => {
    const updated = [newDoc, ...docs];
    setDocs(updated);
    await set("vibescan_docs", updated);
  };

  const handleUnlockPro = async () => {
    setIsPro(true);
    await set("vibescan_pro", true);
    setActiveModal(null);
  };

  const deleteDoc = async (id: string) => {
    const filtered = docs.filter((d) => d.id !== id);
    setDocs(filtered);
    await set("vibescan_docs", filtered);
  };

  const cards = [
    { id: "scan" as const, title: t.scanDoc, desc: t.scanDocDesc, icon: Camera, bg: "from-emerald-500 to-teal-700 border-emerald-300/30" },
    { id: "id" as const, title: t.idCard, desc: t.idCardDesc, icon: CreditCard, bg: "from-blue-600 to-indigo-800 border-blue-300/30" },
    { id: "ocr" as const, title: t.ocrTool, desc: t.ocrToolDesc, icon: ScanText, bg: "from-purple-600 to-fuchsia-800 border-purple-300/30" },
    { id: "sign" as const, title: t.signTool, desc: t.signToolDesc, icon: PenTool, bg: "from-amber-500 to-orange-700 border-amber-300/30" },
    { id: "merge" as const, title: t.mergePdf, desc: t.mergePdfDesc, icon: Layers, bg: "from-rose-600 to-pink-800 border-rose-300/30" },
    { id: "qr" as const, title: t.qrTool, desc: t.qrToolDesc, icon: QrCode, bg: "from-cyan-600 to-sky-800 border-cyan-300/30" },
  ];

  return (
    <div dir={t.dir} className="min-h-screen bg-gradient-to-b from-slate-950 via-emerald-950 to-slate-950 text-white pb-24">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-slate-950/80 border-b border-emerald-500/20 px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img src="/app-icon-512.png" alt="VibeScan AI" className="w-10 h-10 rounded-xl border border-emerald-400/40" />
            <div>
              <h1 className="text-sm sm:text-base font-extrabold bg-gradient-to-r from-emerald-300 to-amber-300 bg-clip-text text-transparent">
                {t.appTitle}
              </h1>
              <p className="text-[11px] text-emerald-200/75 line-clamp-1">{t.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
              aria-label="Language"
              className="bg-slate-900 text-emerald-200 text-xs font-semibold px-2 py-1.5 rounded-lg border border-emerald-500/30"
            >
              {(Object.keys(TRANSLATIONS) as LangCode[]).map((code) => (
                <option key={code} value={code}>
                  {TRANSLATIONS[code].name}
                </option>
              ))}
            </select>

            <button
              onClick={() => setActiveModal("pro")}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                isPro
                  ? "bg-emerald-600/30 text-emerald-300 border border-emerald-400/40"
                  : "bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950"
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{isPro ? t.proActive : t.proBtn}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-5 space-y-6">
        <section className="grid grid-cols-2 gap-3.5">
          {cards.map((card) => {
            const IconComp = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => setActiveModal(card.id)}
                className={`rounded-2xl p-4 text-start bg-gradient-to-br ${card.bg} border active:scale-95 transition`}
              >
                <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center mb-3">
                  <IconComp className="w-6 h-6 text-white" />
                </div>
                <h2 className="font-bold text-base">{card.title}</h2>
                <p className="text-xs text-white/85 mt-1">{card.desc}</p>
              </button>
            );
          })}
        </section>

        <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-900/30 border border-emerald-500/25 text-xs text-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{t.privacyNote}</span>
        </div>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-emerald-200 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-400" />
              <span>{t.recentDocs}</span>
            </h3>
            <span className="text-xs text-emerald-400 font-semibold">{docs.length}</span>
          </div>

          {docs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-500/30 bg-slate-900/40 p-8 text-center text-xs text-emerald-200/70">
              {t.noDocs}
            </div>
          ) : (
            <div className="space-y-2.5">
              {docs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/80 border border-emerald-500/20">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={doc.preview} alt={doc.title} className="w-12 h-12 rounded-lg object-cover bg-white shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">{doc.title}</p>
                      <p className="text-xs text-emerald-300/75">{doc.date} • {doc.pages} PDF</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {doc.pdfDataUrl && (
                      <a href={doc.pdfDataUrl} download={doc.title} className="p-2 rounded-lg bg-emerald-600/25 text-emerald-300">
                        <Download className="w-4 h-4" />
                      </a>
                    )}
                    <button onClick={() => deleteDoc(doc.id)} className="p-2 rounded-lg bg-rose-600/20 text-rose-300">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <VibeScanModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        t={t}
        lang={lang}
        onSaveDoc={handleSaveDoc}
        onUnlockPro={handleUnlockPro}
      />
    </div>
  );
}
export default VibeScanApp;
