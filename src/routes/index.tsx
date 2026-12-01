import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
import Tesseract from "tesseract.js";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { get, set } from "idb-keyval";
import {
  Camera, FileText, ScanText, PenTool, Layers, QrCode, CreditCard,
  Crown, Sparkles, Download, Trash2, Check, Copy, ShieldCheck, Image as ImageIcon, Wand2, X,
} from "lucide-react";
import { TRANSLATIONS, type LangCode } from "../lib/vibescan-i18n";

export const Route = createFileRoute("/")({ component: VibeScanApp });

interface SavedDoc {
  id: string;
  title: string;
  date: string;
  pages: number;
  preview: string;
  pdfDataUrl?: string;
}

function VibeScanApp() {
  const [lang, setLang] = useState<LangCode>("ar");
  const [isPro, setIsPro] = useState(false);
  const [modal, setModal] = useState<null | "scan" | "id" | "ocr" | "sign" | "merge" | "qr" | "pro">(null);
  const [docs, setDocs] = useState<SavedDoc[]>([]);
  const [loading, setLoading] = useState(false);

  const [scanImages, setScanImages] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<"original" | "magic" | "contrast">("magic");
  const [idFront, setIdFront] = useState<string | null>(null);
  const [idBack, setIdBack] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState("");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [qrInput, setQrInput] = useState("https://vibecore.studio");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrScanned, setQrScanned] = useState("");

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    get("vibescan_docs").then((s) => Array.isArray(s) && setDocs(s));
    get("vibescan_pro").then((p) => p === true && setIsPro(true));
  }, []);

  const saveDocs = async (updated: SavedDoc[]) => {
    setDocs(updated);
    await set("vibescan_docs", updated);
  };

  const applyFilter = (src: string, mode: "original" | "magic" | "contrast"): Promise<string> =>
    new Promise((resolve) => {
      if (mode === "original") return resolve(src);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        if (!ctx) return resolve(src);
        ctx.filter = mode === "magic" ? "grayscale(100%) contrast(165%) brightness(112%)" : "contrast(140%) saturate(120%)";
        ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL("image/jpeg", 0.92));
      };
      img.src = src;
    });

  const onScanFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    Array.from(e.target.files).forEach((f) => {
      const r = new FileReader();
      r.onload = () => typeof r.result === "string" && setScanImages((p) => [...p, r.result as string]);
      r.readAsDataURL(f);
    });
  };

  const exportScanPdf = async () => {
    if (!scanImages.length) return;
    setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      for (let i = 0; i < scanImages.length; i++) {
        if (i > 0) pdf.addPage();
        const filtered = await applyFilter(scanImages[i], filterMode);
        pdf.addImage(filtered, "JPEG", 10, 10, 190, 277);
      }
      const title = `VibeScan_${Date.now()}.pdf`;
      pdf.save(title);
      await saveDocs([{ id: `${Date.now()}`, title, date: new Date().toLocaleDateString(), pages: scanImages.length, preview: scanImages, pdfDataUrl: pdf.output("datauristring") }, ...docs]);
      setScanImages([]);
      setModal(null);
    } finally {
      setLoading(false);
    }
  };

  const exportIdPdf = async () => {
    if (!idFront) return;
    setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.addImage(idFront, "JPEG", 35, 25, 140, 88);
      if (idBack) pdf.addImage(idBack, "JPEG", 35, 135, 140, 88);
      const title = `VibeScan_ID_${Date.now()}.pdf`;
      pdf.save(title);
      await saveDocs([{ id: `${Date.now()}`, title, date: new Date().toLocaleDateString(), pages: 1, preview: idFront, pdfDataUrl: pdf.output("datauristring") }, ...docs]);
      setIdFront(null);
      setIdBack(null);
      setModal(null);
    } finally {
      setLoading(false);
    }
  };

  const onOcrFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.;
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      setLoading(true);
      setOcrResult("");
      try {
        const res = await Tesseract.recognize(r.result as string, lang === "ar" ? "ara+eng" : "eng");
        setOcrResult(res.data.text || "No text found.");
      } catch {
        setOcrResult("Error reading image.");
      } finally {
        setLoading(false);
      }
    };
    r.readAsDataURL(f);
  };

  const onMergePdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length < 2) return;
    setLoading(true);
    try {
      const merged = await PDFDocument.create();
      for (const f of Array.from(e.target.files)) {
        const donor = await PDFDocument.load(await f.arrayBuffer());
        const pages = await merged.copyPages(donor, donor.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      a.download = `VibeScan_Merged_${Date.now()}.pdf`;
      a.click();
      setModal(null);
    } finally {
      setLoading(false);
    }
  };

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    setDrawing(true);
    const rect = c.getBoundingClientRect();
    const x = ("touches" in e ? e.touches.clientX : e.clientX) - rect.left;
    const y = ("touches" in e ? e.touches.clientY : e.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const moveDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!drawing || !canvasRef.current) return;
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    const x = ("touches" in e ? e.touches.clientX : e.clientX) - rect.left;
    const y = ("touches" in e ? e.touches.clientY : e.clientY) - rect.top;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#064e3b";
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const saveSignPdf = async () => {
    if (!canvasRef.current) return;
    const img = canvasRef.current.toDataURL("image/png");
    const pdf = new jsPDF();
    pdf.text("Signed with VibeScan AI", 20, 25);
    pdf.addImage(img, "PNG", 20, 40, 120, 50);
    const title = `VibeScan_Signed_${Date.now()}.pdf`;
    pdf.save(title);
    await saveDocs([{ id: `${Date.now()}`, title, date: new Date().toLocaleDateString(), pages: 1, preview: img, pdfDataUrl: pdf.output("datauristring") }, ...docs]);
    setModal(null);
  };

  const onScanQr = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.;
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, c.width, c.height);
        const code = jsQR(data.data, data.width, data.height);
        setQrScanned(code ? code.data : "No QR found");
      };
      img.src = r.result as string;
    };
    r.readAsDataURL(f);
  };

  const tools = [
    { id: "scan" as const, title: t.scanDoc, desc: t.scanDocDesc, icon: Camera, bg: "from-emerald-500 to-teal-700" },
    { id: "id" as const, title: t.idCard, desc: t.idCardDesc, icon: CreditCard, bg: "from-blue-600 to-indigo-800" },
    { id: "ocr" as const, title: t.ocrTool, desc: t.ocrToolDesc, icon: ScanText, bg: "from-purple-600 to-fuchsia-800" },
    { id: "sign" as const, title: t.signTool, desc: t.signToolDesc, icon: PenTool, bg: "from-amber-500 to-orange-700" },
    { id: "merge" as const, title: t.mergePdf, desc: t.mergePdfDesc, icon: Layers, bg: "from-rose-600 to-pink-800" },
    { id: "qr" as const, title: t.qrTool, desc: t.qrToolDesc, icon: QrCode, bg: "from-cyan-600 to-sky-800" },
  ];

  return (
    <div dir={t.dir} className="min-h-screen bg-gradient-to-b from-slate-950 via-emerald-950 to-slate-950 text-white pb-20">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-slate-950/85 border-b border-emerald-500/20 px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img src="/app-icon-512.png" alt="VibeScan AI" className="w-10 h-10 rounded-xl border border-emerald-400/40" />
            <div>
              <h1 className="text-sm sm:text-base font-extrabold bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 bg-clip-text text-transparent">
                {t.appTitle}
              </h1>
              <p className="text-[11px] text-emerald-200/75 line-clamp-1">{t.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as LangCode)}
