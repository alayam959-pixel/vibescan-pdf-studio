import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useRef, useEffect } from "react";
import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
import Tesseract from "tesseract.js";
import jsQR from "jsqr";
import QRCode from "qrcode";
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
  Sparkles,
  Download,
  Trash2,
  Check,
  Copy,
  ShieldCheck,
  Image as ImageIcon,
  Wand2,
  X,
} from "lucide-react";
import { TRANSLATIONS, type LangCode } from "../lib/vibescan-i18n";

export const Route = createFileRoute("/")({
  component: VibeScanApp,
});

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
  const [isPro, setIsPro] = useState<boolean>(false);
  const [activeModal, setActiveModal] = useState<
    null | "scan" | "id" | "ocr" | "sign" | "merge" | "qr" | "pro"
  >(null);
  const [docs, setDocs] = useState<SavedDoc[]>([]);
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

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    get("vibescan_docs").then((saved) => {
      if (Array.isArray(saved)) setDocs(saved);
    });
    get("vibescan_pro").then((proFlag) => {
      if (proFlag === true) setIsPro(true);
    });
  }, []);

  const persistDocs = async (updated: SavedDoc[]) => {
    setDocs(updated);
    await set("vibescan_docs", updated);
  };

  const applyCanvasFilter = (
    src: string,
    mode: "original" | "magic" | "contrast"
  ): Promise<string> => {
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
        const imgSrc = scanImages.at(i) || "";
        const filtered = await applyCanvasFilter(imgSrc, filterMode);
        pdf.addImage(filtered, "JPEG", 10, 10, 190, 277);
      }
      const dataUrl = pdf.output("datauristring");
      const filename = `VibeScan_${new Date().toISOString().slice(0, 10)}.pdf`;
      pdf.save(filename);

      const newDoc: SavedDoc = {
        id: Date.now().toString(),
        title: filename,
        date: new Date().toLocaleDateString(),
        pages: scanImages.length,
        preview: scanImages.at(0) || "",
        pdfDataUrl: dataUrl,
      };
      await persistDocs([newDoc, ...docs]);
      setScanImages([]);
      setActiveModal(null);
    } finally {
      setLoading(false);
    }
  };

  const exportIdCardPdf = async () => {
    if (!idFront) return;
    setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      pdf.addImage(idFront, "JPEG", 35, 25, 140, 88);
      if (idBack) {
        pdf.addImage(idBack, "JPEG", 35, 135, 140, 88);
      }
      const dataUrl = pdf.output("datauristring");
      const filename = `VibeScan_ID_${Date.now()}.pdf`;
      pdf.save(filename);

      const newDoc: SavedDoc = {
        id: Date.now().toString(),
        title: filename,
        date: new Date().toLocaleDateString(),
        pages: 1,
        preview: idFront,
        pdfDataUrl: dataUrl,
      };
      await persistDocs([newDoc, ...docs]);
      setIdFront(null);
      setIdBack(null);
      setActiveModal(null);
    } finally {
      setLoading(false);
    }
  };

  const handleOcrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      setLoading(true);
      setOcrResult("");
      try {
        const res = await Tesseract.recognize(dataUrl, lang === "ar" ? "ara+eng" : "eng");
        setOcrResult(res.data.text || "No text detected.");
      } catch {
        setOcrResult("Could not extract text. Try a clearer image.");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMergePdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length < 2) return;
    setLoading(true);
    try {
      const mergedPdf = await PDFDocument.create();
      for (const file of Array.from(files)) {
        const bytes = await file.arrayBuffer();
        const donor = await PDFDocument.load(bytes);
        const copiedPages = await mergedPdf.copyPages(donor, donor.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }
      const mergedBytes = await mergedPdf.save();
      const blob = new Blob([mergedBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `VibeScan_Merged_${Date.now()}.pdf`;
      a.click();
      setActiveModal(null);
    } finally {
      setLoading(false);
    }
  };

  const getCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      const touch = e.touches.item(0);
      return {
        x: (touch ? touch.clientX : 0) - rect.left,
        y: (touch ? touch.clientY : 0) - rect.top,
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setIsDrawing(true);
    const { x, y } = getCoords(e, canvas);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e, canvas);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#064e3b";
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const saveSignaturePdf = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const signImg = canvas.toDataURL("image/png");
    const pdf = new jsPDF();
    pdf.setFontSize(14);
    pdf.text("Signed via VibeScan AI", 20, 25);
    pdf.addImage(signImg, "PNG", 20, 40, 120, 50);
    const filename = `VibeScan_Signed_${Date.now()}.pdf`;
    pdf.save(filename);
    const newDoc: SavedDoc = {
      id: Date.now().toString(),
      title: filename,
      date: new Date().toLocaleDateString(),
      pages: 1,
      preview: signImg,
      pdfDataUrl: pdf.output("datauristring"),
    };
    await persistDocs([newDoc, ...docs]);
    setActiveModal(null);
  };

  const createQr = async () => {
    if (!qrInput.trim()) return;
    const url = await QRCode.toDataURL(qrInput, { width: 320, margin: 2 });
    setQrDataUrl(url);
  };

  const scanQrFromFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.item(0);
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        setQrScanned(code ? code.data : "No QR code found in image");
      };
      img.src = reader.result as string;
    };
