import React, { useState, useRef } from "react";
import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
import Tesseract from "tesseract.js";
import jsQR from "jsqr";
import QRCode from "qrcode";
import {
  Camera,
  Crown,
  Sparkles,
  Check,
  Copy,
  Image as ImageIcon,
  Wand2,
  Layers,
  X,
} from "lucide-react";
import type { LangCode, TranslationSet } from "../lib/vibescan-i18n";

export type ModalType = null | "scan" | "id" | "ocr" | "sign" | "merge" | "qr" | "pro";

export interface SavedDocItem {
  id: string;
  title: string;
  date: string;
  pages: number;
  preview: string;
  pdfDataUrl?: string;
}

interface Props {
  activeModal: ModalType;
  onClose: () => void;
  t: TranslationSet;
  lang: LangCode;
  onSaveDoc: (doc: SavedDocItem) => Promise<void>;
  onUnlockPro: () => Promise<void>;
}

export function VibeScanModals({
  activeModal,
  onClose,
  t,
  lang,
  onSaveDoc,
  onUnlockPro,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [scanImages, setScanImages] = useState<string[]>([]);
  const [filterMode, setFilterMode] = useState<"original" | "magic" | "contrast">("magic");
  const [idFront, setIdFront] = useState<string | null>(null);
  const [idBack, setIdBack] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [qrInput, setQrInput] = useState("https://vibecore.studio");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrScanned, setQrScanned] = useState<string>("");

  if (!activeModal) return null;

  const applyFilter = (src: string, mode: "original" | "magic" | "contrast"): Promise<string> => {
    return new Promise((resolve) => {
      if (mode === "original") return resolve(src);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(src);
        ctx.filter =
          mode === "magic"
            ? "grayscale(100%) contrast(165%) brightness(112%)"
            : "contrast(140%) saturate(120%)";
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.92));
      };
      img.src = src;
    });
  };

  const handleScanFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setScanImages((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const exportScannedPdf = async () => {
    if (scanImages.length === 0) return;
    setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      for (let i = 0; i < scanImages.length; i++) {
        if (i > 0) pdf.addPage();
        const filtered = await applyFilter(scanImages.at(i) || "", filterMode);
        pdf.addImage(filtered, "JPEG", 10, 10, 190, 277);
      }
      const filename = `VibeScan_${new Date().toISOString().slice(0, 10)}.pdf`;
      pdf.save(filename);
      await onSaveDoc({
        id: Date.now().toString(),
        title: filename,
        date: new Date().toLocaleDateString(),
        pages: scanImages.length,
        preview: scanImages.at(0) || "",
        pdfDataUrl: pdf.output("datauristring"),
      });
      setScanImages([]);
      onClose();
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
      const filename = `VibeScan_ID_${Date.now()}.pdf`;
      pdf.save(filename);
      await onSaveDoc({
        id: Date.now().toString(),
        title: filename,
        date: new Date().toLocaleDateString(),
        pages: 1,
        preview: idFront,
        pdfDataUrl: pdf.output("datauristring"),
      });
      setIdFront(null);
      setIdBack(null);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleOcr = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      setLoading(true);
      setOcrResult("");
      try {
        const res = await Tesseract.recognize(
          reader.result as string,
          lang === "ar" ? "ara+eng" : "eng"
        );
        setOcrResult(res.data.text || "No text detected.");
      } catch {
        setOcrResult("Could not extract text.");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMerge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length < 2) return;
    setLoading(true);
    try {
      const merged = await PDFDocument.create();
      for (const file of Array.from(files)) {
        const donor = await PDFDocument.load(await file.arrayBuffer());
        const pages = await merged.copyPages(donor, donor.getPageIndices());
        pages.forEach((p) => merged.addPage(p));
      }
      const bytes = await merged.save();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      a.download = `VibeScan_Merged_${Date.now()}.pdf`;
      a.click();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const getPos = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const r = canvas.getBoundingClientRect();
    if ("touches" in e) {
      const touch = e.touches.item(0);
      return { x: (touch ? touch.clientX : 0) - r.left, y: (touch ? touch.clientY : 0) - r.top };
    }
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    setIsDrawing(true);
    const { x, y } = getPos(e, c);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const c = canvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e, c);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#064e3b";
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const saveSign = async () => {
    const c = canvasRef.current;
    if (!c) return;
    const img = c.toDataURL("image/png");
    const pdf = new jsPDF();
    pdf.text("Signed via VibeScan AI", 20, 25);
    pdf.addImage(img, "PNG", 20, 40, 120, 50);
    const filename = `VibeScan_Signed_${Date.now()}.pdf`;
    pdf.save(filename);
    await onSaveDoc({
      id: Date.now().toString(),
      title: filename,
      date: new Date().toLocaleDateString(),
      pages: 1,
      preview: img,
      pdfDataUrl: pdf.output("datauristring"),
    });
    onClose();
  };

  const createQr = async () => {
    if (qrInput.trim()) setQrDataUrl(await QRCode.toDataURL(qrInput, { width: 300 }));
  };

  const scanQr = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.item(0);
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

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-base text-emerald-300">
            {activeModal === "scan" && t.scanDoc}
            {activeModal === "id" && t.idCard}
            {activeModal === "ocr" && t.ocrTool}
            {activeModal === "sign" && t.signTool}
            {activeModal === "merge" && t.mergePdf}
            {activeModal === "qr" && t.qrTool}
            {activeModal === "pro" && t.proTitle}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-800 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeModal === "scan" && (
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed border-emerald-500/40 bg-emerald-950/30 cursor-pointer">
              <Camera className="w-8 h-8 text-emerald-400" />
              <span className="text-sm font-semibold text-emerald-200">{t.scanDocDesc}</span>
              <input type="file" accept="image/*" capture="environment" multiple onChange={handleScanFiles} className="hidden" />
            </label>
