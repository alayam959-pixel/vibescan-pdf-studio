import React, { useState, useRef } from "react";
import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
import Tesseract from "tesseract.js";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { Camera, Crown, Sparkles, Check, Copy, Image as ImageIcon, Wand2, Layers, X } from "lucide-react";
import type { LangCode, TranslationSet } from "../lib/vibescan-i18n";

export type ModalType = null | "scan" | "id" | "ocr" | "sign" | "merge" | "qr" | "pro";
export interface SavedDocItem { id: string; title: string; date: string; pages: number; preview: string; pdfDataUrl?: string; }
interface Props { activeModal: ModalType; onClose: () => void; t: TranslationSet; lang: LangCode; onSaveDoc: (d: SavedDocItem) => Promise<void>; onUnlockPro: () => Promise<void>; }

export function VibeScanModals({ activeModal, onClose, t, lang, onSaveDoc, onUnlockPro }: Props) {
  const [loading, setLoading] = useState(false);
  const [scanImages, setScanImages] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<"original" | "magic" | "contrast">("magic");
  const [idFront, setIdFront] = useState<string | null>(null);
  const [idBack, setIdBack] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState("");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [qrInput, setQrInput] = useState("https://vibecore.studio");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrScanned, setQrScanned] = useState("");

  if (!activeModal) return null;

  const applyFilter = (src: string): Promise<string> => new Promise((res) => {
    if (filterMode === "original") return res(src);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d"); if (!ctx) return res(src);
      ctx.filter = filterMode === "magic" ? "grayscale(100%) contrast(165%) brightness(112%)" : "contrast(140%) saturate(120%)";
      ctx.drawImage(img, 0, 0); res(c.toDataURL("image/jpeg", 0.92));
    };
    img.src = src;
  });

  const readFiles = (files: FileList | null, cb: (url: string) => void) => {
    if (!files) return;
    Array.from(files).forEach((f) => { const r = new FileReader(); r.onload = () => { if (typeof r.result === "string") cb(r.result); }; r.readAsDataURL(f); });
  };

  const exportScan = async () => {
    if (!scanImages.length) return; setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      for (let i = 0; i < scanImages.length; i++) { if (i > 0) pdf.addPage(); pdf.addImage(await applyFilter(scanImages.at(i) || ""), "JPEG", 10, 10, 190, 277); }
      const title = `VibeScan_${Date.now()}.pdf`; pdf.save(title);
      await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: scanImages.length, preview: scanImages.at(0) || "", pdfDataUrl: pdf.output("datauristring") });
      setScanImages([]); onClose();
    } finally { setLoading(false); }
  };

  const exportId = async () => {
    if (!idFront) return; setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.addImage(idFront, "JPEG", 35, 25, 140, 88); if (idBack) pdf.addImage(idBack, "JPEG", 35, 135, 140, 88);
      const title = `VibeScan_ID_${Date.now()}.pdf`; pdf.save(title);
      await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: 1, preview: idFront, pdfDataUrl: pdf.output("datauristring") });
      setIdFront(null); setIdBack(null); onClose();
    } finally { setLoading(false); }
  };

  const runOcr = (e: React.ChangeEvent<HTMLInputElement>) => readFiles(e.target.files, async (url) => {
    setLoading(true); setOcrResult("");
    try { const r = await Tesseract.recognize(url, lang === "ar" ? "ara+eng" : "eng"); setOcrResult(r.data.text || "No text"); }
    catch { setOcrResult("OCR Error"); } finally { setLoading(false); }
  });

  const runMerge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files || files.length < 2) return; setLoading(true);
    try {
      const m = await PDFDocument.create();
      for (const f of Array.from(files)) { const d = await PDFDocument.load(await f.arrayBuffer()); (await m.copyPages(d, d.getPageIndices())).forEach((p) => m.addPage(p)); }
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([await m.save()], { type: "application/pdf" })); a.download = `VibeScan_Merged_${Date.now()}.pdf`; a.click(); onClose();
    } finally { setLoading(false); }
  };

  const pos = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>, c: HTMLCanvasElement) => {
    const r = c.getBoundingClientRect();
    if ("touches" in e) { const t0 = e.touches.item(0); return { x: (t0 ? t0.clientX : 0) - r.left, y: (t0 ? t0.clientY : 0) - r.top }; }
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onDown = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current; const ctx = c?.getContext("2d"); if (!c || !ctx) return;
    setIsDrawing(true); const p = pos(e, c); ctx.beginPath(); ctx.moveTo(p.x, p.y);
  };

  const onMove = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return; const ctx = canvasRef.current.getContext("2d"); if (!ctx) return;
    const p = pos(e, canvasRef.current); ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#064e3b"; ctx.lineTo(p.x, p.y); ctx.stroke();
  };

  const saveSign = async () => {
    const c = canvasRef.current; if (!c) return; const img = c.toDataURL("image/png");
    const pdf = new jsPDF(); pdf.text("Signed via VibeScan AI", 20, 25); pdf.addImage(img, "PNG", 20, 40, 120, 50);
    const title = `VibeScan_Signed_${Date.now()}.pdf`; pdf.save(title);
    await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: 1, preview: img, pdfDataUrl: pdf.output("datauristring") });
    onClose();
  };

  const scanQr = (e: React.ChangeEvent<HTMLInputElement>) => readFiles(e.target.files, (url) => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); if (!ctx) return;
      ctx.drawImage(img, 0, 0); const d = ctx.getImageData(0, 0, c.width, c.height); const code = jsQR(d.data, d.width, d.height);
      setQrScanned(code ? code.data : "No QR found");
    }; img.src = url;
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-base text-emerald-300">{t.appTitle}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button>
        </div>

        {activeModal === "scan" && (
          <div className="space-y-4">
            <label className="flex flex-col items-center p-6 rounded-2xl border-2 border-dashed border-emerald-500/40 bg-emerald-950/30 cursor-pointer">
              <Camera className="w-8 h-8 text-emerald-400" /><span className="text-sm font-semibold text-emerald-200 mt-1">{t.scanDocDesc}</span>
              <input type="file" accept="image/*" capture="environment" multiple onChange={(e) => readFiles(e.target.files, (u) => setScanImages((p) => [...p, u]))} className="hidden" />
            </label>
            {scanImages.length > 0 && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {(["original", "magic", "contrast"] as const).map((m) => (
                    <button key={m} onClick={() => setFilterMode(m)} className={`flex-1 py-2 rounded-xl text-xs font-bold ${filterMode === m ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-200"}`}>
                      {m === "original" ? t.filterOriginal : m === "magic" ? t.filterMagic : t.filterContrast}
                    </button>
                  ))}
                </div>
                <button onClick={exportScan} disabled={loading} className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm">{loading ? t.processing : `${t.exportPdf} (${scanImages.length})`}</button>
              </div>
            )}
          </div>
        )}

        {activeModal === "id" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col items-center p-4 rounded-xl border border-dashed border-blue-400/50 bg-blue-950/30 cursor-pointer">
                <ImageIcon className="w-6 h-6 text-blue-300 mb-1" /><span className="text-xs font-bold">Front / الأمامي</span>
                <input type="file" accept="image/*" capture="environment" onChange={(e) => readFiles(e.target.files, setIdFront)} className="hidden" />
              </label>
              <label className="flex flex-col items-center p-4 rounded-xl border border-dashed border-blue-400/50 bg-blue-950/30 cursor-pointer">
                <ImageIcon className="w-6 h-6 text-blue-300 mb-1" /><span className="text-xs font-bold">Back / الخلفي</span>
                <input type="file" accept="image/*" capture="environment" onChange={(e) => readFiles(e.target.files, setIdBack)} className="hidden" />
              </label>
            </div>
