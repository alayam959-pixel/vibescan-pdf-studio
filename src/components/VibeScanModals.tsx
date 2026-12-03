import React, { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
import Tesseract from "tesseract.js";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { Camera, Crown, Sparkles, Check, Copy, Image as ImageIcon, Wand2, Layers, X, Download, Share2, SwitchCamera } from "lucide-react";
import type { LangCode, TranslationSet } from "../lib/vibescan-i18n";

export type ModalType = null | "scan" | "id" | "ocr" | "sign" | "merge" | "qr" | "pro";
export interface SavedDocItem { id: string; title: string; date: string; pages: number; preview: string; pdfDataUrl?: string; }
interface Props { activeModal: ModalType; onClose: () => void; t: TranslationSet; lang: LangCode; onSaveDoc: (d: SavedDocItem) => Promise<void>; onUnlockPro: () => Promise<void>; }

declare global {
  interface Window { AndroidDownloader?: { saveBase64File: (base64Data: string, fileName: string, mimeType: string) => void }; }
}

export function downloadToDevice(dataUrl: string, fileName: string, mimeType = "application/pdf") {
  if (window.AndroidDownloader && typeof window.AndroidDownloader.saveBase64File === "function") {
    window.AndroidDownloader.saveBase64File(dataUrl, fileName, mimeType);
    return;
  }
  const a = document.createElement("a");
  a.href = dataUrl; a.download = fileName;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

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
  const [cameraTarget, setCameraTarget] = useState<null | "scan" | "idFront" | "idBack" | "ocr" | "qr">(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach((tr) => tr.stop()); streamRef.current = null; }
    setCameraTarget(null);
  };

  useEffect(() => {
    if (!cameraTarget) return;
    let off = false;
    (async () => {
      try {
        if (streamRef.current) streamRef.current.getTracks().forEach((tr) => tr.stop());
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (off) { st.getTracks().forEach((tr) => tr.stop()); return; }
        streamRef.current = st;
        if (videoRef.current) { videoRef.current.srcObject = st; await videoRef.current.play(); }
      } catch {
        alert(lang === "ar" ? "يرجى السماح بإذن الكاميرا" : "Allow camera permission");
        setCameraTarget(null);
      }
    })();
    return () => { off = true; };
  }, [cameraTarget, facingMode, lang]);

  useEffect(() => { if (!activeModal) stopCamera(); }, [activeModal]);
  if (!activeModal) return null;

  const capturePhoto = async () => {
    const v = videoRef.current; if (!v || !cameraTarget) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth || 1280; c.height = v.videoHeight || 720;
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.drawImage(v, 0, 0, c.width, c.height);
    const u = c.toDataURL("image/jpeg", 0.92); const tg = cameraTarget; stopCamera();
    if (tg === "scan") setScanImages((p) => [...p, u]);
    else if (tg === "idFront") setIdFront(u);
    else if (tg === "idBack") setIdBack(u);
    else if (tg === "ocr") await processOcrImage(u);
    else if (tg === "qr") processQrImage(u);
  };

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
      for (let i = 0; i < scanImages.length; i++) { if (i > 0) pdf.addPage(); pdf.addImage(await applyFilter(scanImages[i]), "JPEG", 10, 10, 190, 277); }
      const title = `VibeScan_${Date.now()}.pdf`; const dataUrl = pdf.output("datauristring");
      downloadToDevice(dataUrl, title, "application/pdf");
      await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: scanImages.length, preview: scanImages[0], pdfDataUrl: dataUrl });
      setScanImages([]); onClose();
    } finally { setLoading(false); }
  };

  const exportId = async () => {
    if (!idFront) return; setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.addImage(idFront, "JPEG", 35, 25, 140, 88); if (idBack) pdf.addImage(idBack, "JPEG", 35, 135, 140, 88);
      const title = `VibeScan_ID_${Date.now()}.pdf`; const dataUrl = pdf.output("datauristring");
      downloadToDevice(dataUrl, title, "application/pdf");
      await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: 1, preview: idFront, pdfDataUrl: dataUrl });
      setIdFront(null); setIdBack(null); onClose();
    } finally { setLoading(false); }
  };

  const processOcrImage = async (url: string) => {
    setLoading(true); setOcrResult("");
    try { const r = await Tesseract.recognize(url, lang === "ar" ? "ara+eng" : "eng"); setOcrResult(r.data.text?.trim() || "No text"); }
    catch { setOcrResult("OCR Error"); } finally { setLoading(false); }
  };

  const runOcr = (e: React.ChangeEvent<HTMLInputElement>) => readFiles(e.target.files, processOcrImage);

  const runMerge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; if (!files || files.length < 2) return; setLoading(true);
    try {
      const m = await PDFDocument.create();
      for (const f of Array.from(files)) { const d = await PDFDocument.load(await f.arrayBuffer()); (await m.copyPages(d, d.getPageIndices())).forEach((p) => m.addPage(p)); }
      const bytes = await m.save();
      const b64 = btoa(new Uint8Array(bytes).reduce((acc, b) => acc + String.fromCharCode(b), ""));
      const dataUrl = `data:application/pdf;base64,${b64}`; const title = `VibeScan_Merged_${Date.now()}.pdf`;
      downloadToDevice(dataUrl, title, "application/pdf");
      await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: m.getPageCount(), preview: "/app-icon-512.png", pdfDataUrl: dataUrl });
      onClose();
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
    const c = canvasRef.current; if (!c) return; const img = c.toDataURL("image/png"); const pdf = new jsPDF();
    pdf.text("Signed via VibeScan AI", 20, 25); pdf.addImage(img, "PNG", 20, 40, 120, 50);
    const title = `VibeScan_Signed_${Date.now()}.pdf`; const dataUrl = pdf.output("datauristring");
    downloadToDevice(dataUrl, title, "application/pdf");
    await onSaveDoc({ id: Date.now().toString(), title, date: new Date().toLocaleDateString(), pages: 1, preview: img, pdfDataUrl: dataUrl });
    onClose();
  };
  const processQrImage = (url: string) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); if (!ctx) return;
      ctx.drawImage(img, 0, 0); const d = ctx.getImageData(0, 0, c.width, c.height); const code = jsQR(d.data, d.width, d.height);
      setQrScanned(code ? code.data : "No QR");
    };
    img.src = url;
  };
  const scanQr = (e: React.ChangeEvent<HTMLInputElement>) => readFiles(e.target.files, processQrImage);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-end sm:items-center justify-center p-3">
      {cameraTarget && (
        <div className="fixed inset-0 z-60 bg-black flex flex-col justify-between">
          <div className="flex items-center justify-between p-4 bg-black/60">
            <button onClick={stopCamera} className="p-2.5 rounded-full bg-slate-800 text-white"><X className="w-5 h-5" /></button>
            <span className="text-sm font-bold text-emerald-300">{facingMode === "environment" ? (lang === "ar" ? "الكاميرا الخلفية HD" : "Rear Camera") : (lang === "ar" ? "الأمامية" : "Front")}</span>
            <button onClick={() => setFacingMode((f) => (f === "environment" ? "user" : "environment"))} className="p-2.5 rounded-full bg-slate-800 text-emerald-300"><SwitchCamera className="w-5 h-5" /></button>
          </div>
          <video ref={videoRef} playsInline autoPlay muted className="w-full flex-1 object-cover" />
          <div className="p-6 bg-black/70 flex justify-center"><button onClick={capturePhoto} className="w-16 h-16 rounded-full border-4 border-emerald-400 bg-white flex items-center justify-center"><Camera className="w-7 h-7 text-slate-950" /></button></div>
        </div>
      )}
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3"><h3 className="font-bold text-base text-emerald-300">{t.appTitle}</h3><button onClick={onClose} className="p-1.5 rounded-full bg-slate-800 text-slate-300"><X className="w-4 h-4" /></button></div>
        {activeModal === "scan" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => { setFacingMode("environment"); setCameraTarget("scan"); }} className="flex flex-col items-center p-5 rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/50 text-emerald-200"><Camera className="w-8 h-8 text-emerald-400 mb-1" /><span className="text-xs font-bold">{lang === "ar" ? "الكاميرا الخلفية" : "Rear Cam"}</span></button>
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-emerald-500/40 bg-slate-800/50 cursor-pointer text-emerald-200"><ImageIcon className="w-8 h-8 text-emerald-400 mb-1" /><span className="text-xs font-bold">{lang === "ar" ? "المعرض" : "Gallery"}</span><input type="file" accept="image/*" multiple onChange={(e) => readFiles(e.target.files, (u) => setScanImages((p) => [...p, u]))} className="hidden" /></label>
            </div>
            {scanImages.length > 0 && (
              <div className="space-y-3">
                <div className="flex gap-2">{(["original", "magic", "contrast"] as const).map((m) => (<button key={m} onClick={() => setFilterMode(m)} className={`flex-1 py-2 rounded-xl text-xs font-bold ${filterMode === m ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-300"}`}><Wand2 className="w-3.5 h-3.5 inline mx-1" />{m.toUpperCase()}</button>))}</div>
                <div className="grid grid-cols-3 gap-2">{scanImages.map((src, idx) => (<img key={idx} src={src} alt="p" className="h-24 w-full object-cover rounded-xl" />))}</div>
                <button onClick={exportScan} disabled={loading} className="w-full py-3.5 rounded-2xl bg-emerald-500 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"><Download className="w-4 h-4" /><span>{loading ? "..." : lang === "ar" ? `حفظ PDF في الهاتف (${scanImages.length})` : `Save PDF (${scanImages.length})`}</span></button>
              </div>
            )}
          </div>
        )}
        {activeModal === "id" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><button onClick={() => { setFacingMode("environment"); setCameraTarget("idFront"); }} className="w-full py-4 px-2 rounded-2xl bg-blue-900/40 border border-blue-400/40 text-xs font-bold text-blue-200 flex flex-col items-center gap-1"><Camera className="w-6 h-6" /><span>{lang === "ar" ? "الأمامي كاميرا" : "Front"}</span></button><label className="block text-center py-2 rounded-xl bg-slate-800 text-[11px] text-slate-300 cursor-pointer">{lang === "ar" ? "المعرض" : "Gallery"}<input type="file" accept="image/*" onChange={(e) => readFiles(e.target.files, setIdFront)} className="hidden" /></label>{idFront && <img src={idFront} alt="f" className="h-20 w-full object-cover rounded-xl" />}</div>
              <div className="space-y-2"><button onClick={() => { setFacingMode("environment"); setCameraTarget("idBack"); }} className="w-full py-4 px-2 rounded-2xl bg-blue-900/40 border border-blue-400/40 text-xs font-bold text-blue-200 flex flex-col items-center gap-1"><Camera className="w-6 h-6" /><span>{lang === "ar" ? "الخلفي كاميرا" : "Back"}</span></button><label className="block text-center py-2 rounded-xl bg-slate-800 text-[11px] text-slate-300 cursor-pointer">{lang === "ar" ? "المعرض" : "Gallery"}<input type="file" accept="image/*" onChange={(e) => readFiles(e.target.files, setIdBack)} className="hidden" /></label>{idBack && <img src={idBack} alt="b" className="h-20 w-full object-cover rounded-xl" />}</div>
            </div>
            {idFront && (<button onClick={exportId} disabled={loading} className="w-full py-3.5 rounded-2xl bg-blue-500 text-white font-extrabold text-sm flex items-center justify-center gap-2"><Download className="w-4 h-4" /><span>{loading ? "..." : lang === "ar" ? "حفظ الهوية PDF" : "Save ID PDF"}</span></button>)}
          </div>
        )}
        {activeModal === "ocr" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => { setFacingMode("environment"); setCameraTarget("ocr"); }} className="flex flex-col items-center p-5 rounded-2xl border-2 border-purple-500/50 bg-purple-950/40 text-purple-200"><Camera className="w-7 h-7 mb-1" /><span className="text-xs font-bold">{lang === "ar" ? "تصوير نص" : "Camera OCR"}</span></button>
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-purple-500/40 bg-slate-800/50 cursor-pointer text-purple-200"><Sparkles className="w-7 h-7 mb-1" /><span className="text-xs font-bold">{lang === "ar" ? "المعرض" : "Gallery"}</span><input type="file" accept="image/*" onChange={runOcr} className="hidden" /></label>
            </div>
            {loading && <p className="text-center text-xs text-purple-300">...</p>}
            {ocrResult && (<div className="space-y-2.5"><textarea value={ocrResult} onChange={(e) => setOcrResult(e.target.value)} rows={5} className="w-full rounded-2xl bg-slate-950 border border-purple-500/30 p-3 text-xs text-white" /><div className="grid grid-cols-2 gap-2"><button onClick={() => { navigator.clipboard.writeText(ocrResult); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5">{copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}<span>{copied ? "OK" : lang === "ar" ? "نسخ" : "Copy"}</span></button><button onClick={() => { if (navigator.share) navigator.share({ title: "VibeScan OCR", text: ocrResult }); }} className="py-3 rounded-xl bg-purple-600 text-white font-bold text-xs flex items-center justify-center gap-1.5"><Share2 className="w-4 h-4" /><span>{lang === "ar" ? "مشاركة" : "Share"}</span></button></div></div>)}
          </div>
        )}
        {activeModal === "sign" && (
          <div className="space-y-3">
            <canvas ref={canvasRef} width={340} height={170} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={() => setIsDrawing(false)} onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={() => setIsDrawing(false)} className="w-full rounded-2xl bg-white border-2 border-amber-400 touch-none" />
            <div className="flex gap-2"><button onClick={() => { const c = canvasRef.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); }} className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">{lang === "ar" ? "مسح" : "Clear"}</button><button onClick={saveSign} className="flex-2 py-3 px-5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5"><Download className="w-4 h-4" /><span>{lang === "ar" ? "حفظ التوقيع PDF" : "Save PDF"}</span></button></div>
          </div>
        )}
        {activeModal === "merge" && (<label className="flex flex-col items-center p-7 rounded-2xl border-2 border-dashed border-rose-500/40 bg-rose-950/20 cursor-pointer"><Layers className="w-8 h-8 text-rose-400 mb-2" /><span className="text-xs font-bold text-rose-200">{loading ? "..." : lang === "ar" ? "دمج ملفات PDF" : "Merge PDFs"}</span><input type="file" accept="application/pdf" multiple onChange={runMerge} className="hidden" /></label>)}
        {activeModal === "qr" && (
          <div className="space-y-4">
            <div className="flex gap-2"><input value={qrInput} onChange={(e) => setQrInput(e.target.value)} className="flex-1 rounded-xl bg-slate-950 border border-cyan-500/30 px-3 py-2 text-xs text-white" /><button onClick={async () => setQrDataUrl(await QRCode.toDataURL(qrInput || "https://vibecore.studio", { width: 400 }))} className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs">QR</button></div>
