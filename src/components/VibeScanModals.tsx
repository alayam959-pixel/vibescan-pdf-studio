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
