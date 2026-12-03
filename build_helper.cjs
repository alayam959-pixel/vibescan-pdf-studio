const fs = require("fs");

const modalCode = `import React,{useState,useRef}from"react";
import{jsPDF}from"jspdf";import{PDFDocument}from"pdf-lib";
import Tesseract from"tesseract.js";import jsQR from"jsqr";import QRCode from"qrcode";
import{Camera,Crown,Check,Copy,Image as ImageIcon,Wand2,Layers,X,Download}from"lucide-react";
import type{LangCode,TranslationSet}from"../lib/vibescan-i18n";

export type ModalType=null|"scan"|"id"|"ocr"|"sign"|"merge"|"qr"|"pro";
export interface SavedDocItem{id:string;title:string;date:string;pages:number;preview:string;pdfDataUrl?:string;}
interface Props{activeModal:ModalType;onClose:()=>void;t:TranslationSet;lang:LangCode;onSaveDoc:(d:SavedDocItem)=>Promise<void>;onUnlockPro:()=>Promise<void>;}
declare global{interface Window{AndroidDownloader?:{saveBase64File:(b:string,f:string,m:string)=>void};}}

export function downloadToDevice(u:string,f:string,m="application/pdf"){
  if(window.AndroidDownloader?.saveBase64File){window.AndroidDownloader.saveBase64File(u,f,m);return;}
  const a=document.createElement("a");a.href=u;a.download=f;document.body.appendChild(a);a.click();document.body.removeChild(a);
}

export function VibeScanModals({activeModal,onClose,t,lang,onSaveDoc,onUnlockPro}:Props){
  const[loading,setLoading]=useState(false);
  const[scanImages,setScanImages]=useState<string[]>([]);
  const[filterMode,setFilterMode]=useState<"original"|"magic"|"contrast">("magic");
  const[idFront,setIdFront]=useState<string|null>(null);
  const[idBack,setIdBack]=useState<string|null>(null);
  const[ocrResult,setOcrResult]=useState("");
  const[copied,setCopied]=useState(false);
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const[isDrawing,setIsDrawing]=useState(false);
  const[qrInput,setQrInput]=useState("https://vibecore.studio");
  const[qrDataUrl,setQrDataUrl]=useState("");
  const[qrScanned,setQrScanned]=useState("");

  if(!activeModal)return null;

  const applyFilter=(src:string):Promise<string>=>new Promise(r=>{
    if(filterMode==="original")return r(src);
    const i=new Image();
    i.onload=()=>{
      const c=document.createElement("canvas");c.width=i.width;c.height=i.height;
      const x=c.getContext("2d");if(!x)return r(src);
      x.filter=filterMode==="magic"?"grayscale(100%) contrast(165%) brightness(112%)":"contrast(140%) saturate(120%)";
      x.drawImage(i,0,0);r(c.toDataURL("image/jpeg",0.92));
    };
    i.src=src;
  });

  const readFiles=(fl:FileList|null,cb:(u:string)=>void)=>{
    if(!fl)return;
    Array.from(fl).forEach(f=>{
      const r=new FileReader();
      r.onload=()=>{if(typeof r.result==="string")cb(r.result);};
      r.readAsDataURL(f);
    });
  };

  const exportScan=async()=>{
    if(!scanImages.length)return;setLoading(true);
    try{
      const p=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
      for(let i=0;i<scanImages.length;i++){if(i>0)p.addPage();p.addImage(await applyFilter(scanImages[i]),"JPEG",10,10,190,277);}
      const title="VibeScan_"+Date.now()+".pdf";const d=p.output("datauristring");
      downloadToDevice(d,title);
      await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:scanImages.length,preview:scanImages[0],pdfDataUrl:d});
      setScanImages([]);onClose();
    }finally{setLoading(false);}
  };

  const exportId=async()=>{
    if(!idFront)return;setLoading(true);
    try{
      const p=new jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
      p.addImage(idFront,"JPEG",35,25,140,88);
      if(idBack)p.addImage(idBack,"JPEG",35,135,140,88);
      const title="VibeScan_ID_"+Date.now()+".pdf";const d=p.output("datauristring");
      downloadToDevice(d,title);
      await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:1,preview:idFront,pdfDataUrl:d});
      setIdFront(null);setIdBack(null);onClose();
    }finally{setLoading(false);}
  };

  const doOcr=async(u:string)=>{
    setLoading(true);setOcrResult("");
    try{const r=await Tesseract.recognize(u,lang==="ar"?"ara+eng":"eng");setOcrResult(r.data.text?.trim()||"No text");}
    catch{setOcrResult("OCR Error");}finally{setLoading(false);}
  };

  const runMerge=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const fl=e.target.files;if(!fl||fl.length<2)return;setLoading(true);
    try{
      const m=await PDFDocument.create();
      for(const f of Array.from(fl)){const doc=await PDFDocument.load(await f.arrayBuffer());const pgs=await m.copyPages(doc,doc.getPageIndices());pgs.forEach(pg=>m.addPage(pg));}
      const b=await m.save();const r=new FileReader();
      r.onload=async()=>{const d=r.result as string;const title="VibeScan_Merged_"+Date.now()+".pdf";downloadToDevice(d,title);await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:m.getPageCount(),preview:"",pdfDataUrl:d});onClose();};
      r.readAsDataURL(new Blob([b],{type:"application/pdf"}));
    }finally{setLoading(false);}
  };

  const pos=(e:any,c:HTMLCanvasElement)=>{const r=c.getBoundingClientRect();const t0=e.touches?.[0];return{x:(t0?t0.clientX:e.clientX)-r.left,y:(t0?t0.clientY:e.clientY)-r.top};};
  const onDown=(e:any)=>{const c=canvasRef.current;const x=c?.getContext("2d");if(!c||!x)return;setIsDrawing(true);const p=pos(e,c);x.beginPath();x.moveTo(p.x,p.y);};
  const onMove=(e:any)=>{if(!isDrawing||!canvasRef.current)return;const x=canvasRef.current.getContext("2d");if(!x)return;const p=pos(e,canvasRef.current);x.lineWidth=3;x.lineCap="round";x.strokeStyle="#064e3b";x.lineTo(p.x,p.y);x.stroke();};
  const saveSign=async()=>{const c=canvasRef.current;if(!c)return;const img=c.toDataURL("image/png");const p=new jsPDF();p.text("Signed via VibeScan AI",20,25);p.addImage(img,"PNG",20,40,120,50);const title="VibeScan_Signed_"+Date.now()+".pdf";const d=p.output("datauristring");downloadToDevice(d,title);await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:1,preview:img,pdfDataUrl:d});onClose();};
  const doQr=(u:string)=>{const i=new Image();i.onload=()=>{const c=document.createElement("canvas");c.width=i.width;c.height=i.height;const x=c.getContext("2d");if(!x)return;x.drawImage(i,0,0);const d=x.getImageData(0,0,c.width,c.height);const code=jsQR(d.data,d.width,d.height);setQrScanned(code?code.data:"No QR");};i.src=u;};

  return(
    <div className="fixed inset-0 z-50 bg-black/85 flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-base text-emerald-300">{t.appTitle}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-800 text-slate-300"><X className="w-4 h-4"/></button>
        </div>
        {activeModal==="scan"&&(
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-emerald-500/50 bg-emerald-950/50 cursor-pointer text-emerald-200"><Camera className="w-8 h-8 text-emerald-400 mb-1"/><span className="text-xs font-bold">{lang==="ar"?"الكاميرا":"Camera"}</span><input type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,u=>setScanImages(p=>[...p,u]))} className="hidden"/></label>
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-emerald-500/40 bg-slate-800/50 cursor-pointer text-emerald-200"><ImageIcon className="w-8 h-8 text-emerald-400 mb-1"/><span className="text-xs font-bold">{lang==="ar"?"المعرض":"Gallery"}</span><input type="file" accept="image/*" multiple onChange={e=>readFiles(e.target.files,u=>setScanImages(p=>[...p,u]))} className="hidden"/></label>
            </div>
            {scanImages.length>0&&(
              <div className="space-y-3">
                <div className="flex gap-2">{(["magic","contrast","original"]as const).map(m=>(<button key={m} onClick={()=>setFilterMode(m)} className={\`flex-1 py-2 rounded-xl text-xs font-bold \${filterMode===m?"bg-emerald-500 text-slate-950":"bg-slate-800 text-slate-300"}\`}>{m}</button>))}</div>
                <div className="grid grid-cols-3 gap-2">{scanImages.map((s,i)=>(<img key={i} src={s} className="w-full h-24 object-cover rounded-xl border border-emerald-500/30"/>))}</div>
                <button onClick={exportScan} disabled={loading} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2"><Download className="w-4 h-4"/>{loading?"...":t.exportPdf} ({scanImages.length})</button>
              </div>
            )}
          </div>
        )}
        {activeModal==="id"&&(
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-amber-500/50 bg-slate-800/50 cursor-pointer text-amber-200"><Camera className="w-7 h-7 text-amber-400 mb-1"/><span className="text-xs font-bold">{idFront?"Front OK":t.frontSide}</span><input type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,u=>setIdFront(u))} className="hidden"/></label>
              <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-amber-500/50 bg-slate-800/50 cursor-pointer text-amber-200"><Camera className="w-7 h-7 text-amber-400 mb-1"/><span className="text-xs font-bold">{idBack?"Back OK":t.backSide}</span><input type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,u=>setIdBack(u))} className="hidden"/></label>
            </div>
