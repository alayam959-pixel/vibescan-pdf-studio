const fs = require("fs");

const modalCode = `import React,{useState,useRef}from"react";
import{jsPDF}from"jspdf";import{PDFDocument}from"pdf-lib";
import Tesseract from"tesseract.js";import jsQR from"jsqr";import QRCode from"qrcode";
import{Camera,Crown,Copy,Image as ImageIcon,X}from"lucide-react";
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
  const[idFront,setIdFront]=useState<string|null>(null);
  const[idBack,setIdBack]=useState<string|null>(null);
  const[ocrResult,setOcrResult]=useState("");
  const canvasRef=useRef<HTMLCanvasElement|null>(null);
  const[isDrawing,setIsDrawing]=useState(false);
  const[qrInput,setQrInput]=useState("https://vibecore.studio");
  const[qrDataUrl,setQrDataUrl]=useState("");

  if(!activeModal)return null;

  const readFiles=(fl:FileList|null,cb:(u:string)=>void)=>{
    if(!fl)return;
    Array.from(fl).forEach(f=>{const r=new FileReader();r.onload=()=>{if(typeof r.result==="string")cb(r.result);};r.readAsDataURL(f);});
  };

  const exportScan=async()=>{
    if(!scanImages.length)return;setLoading(true);
    try{
      const p=new jsPDF();
      scanImages.forEach((img,i)=>{if(i>0)p.addPage();p.addImage(img,"JPEG",10,10,190,277);});
      const title="VibeScan_"+Date.now()+".pdf";const d=p.output("datauristring");
      downloadToDevice(d,title);
      await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:scanImages.length,preview:scanImages[0],pdfDataUrl:d});
      setScanImages([]);onClose();
    }finally{setLoading(false);}
  };

  const exportId=async()=>{
    if(!idFront)return;setLoading(true);
    try{
      const p=new jsPDF();
      p.addImage(idFront,"JPEG",35,25,140,88);
      if(idBack)p.addImage(idBack,"JPEG",35,135,140,88);
      const title="VibeScan_ID_"+Date.now()+".pdf";const d=p.output("datauristring");
      downloadToDevice(d,title);
      await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:1,preview:idFront,pdfDataUrl:d});
      setIdFront(null);setIdBack(null);onClose();
    }finally{setLoading(false);}
  };

  const doOcr=async(u:string)=>{setLoading(true);try{const r=await Tesseract.recognize(u,lang==="ar"?"ara+eng":"eng");setOcrResult(r.data.text||"");}finally{setLoading(false);}};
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
  const saveSign=async()=>{const c=canvasRef.current;if(!c)return;const img=c.toDataURL("image/png");const p=new jsPDF();p.addImage(img,"PNG",20,40,120,50);const title="VibeScan_Signed_"+Date.now()+".pdf";const d=p.output("datauristring");downloadToDevice(d,title);await onSaveDoc({id:Date.now().toString(),title,date:new Date().toLocaleDateString(),pages:1,preview:img,pdfDataUrl:d});onClose();};

  return(
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3">
      <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-emerald-500/30 p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <h3 className="font-bold text-emerald-300">{t.appTitle}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-800 text-slate-300"><X className="w-4 h-4"/></button>
        </div>
        {activeModal==="scan"&&(
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className="p-4 rounded-2xl border border-emerald-500/50 bg-emerald-950/50 text-center text-emerald-200 cursor-pointer"><Camera className="w-7 h-7 mx-auto mb-1"/><span className="text-xs font-bold">Camera</span><input type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,u=>setScanImages(p=>[...p,u]))} className="hidden"/></label>
              <label className="p-4 rounded-2xl border border-emerald-500/40 bg-slate-800/50 text-center text-emerald-200 cursor-pointer"><ImageIcon className="w-7 h-7 mx-auto mb-1"/><span className="text-xs font-bold">Gallery</span><input type="file" accept="image/*" multiple onChange={e=>readFiles(e.target.files,u=>setScanImages(p=>[...p,u]))} className="hidden"/></label>
            </div>
            {scanImages.length>0&&(<button onClick={exportScan} disabled={loading} className="w-full py-3 rounded-xl bg-emerald-500 text-slate-950 font-bold">{loading?"...":t.exportPdf}</button>)}
          </div>
        )}
        {activeModal==="id"&&(
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label htmlFor="idF" className="p-4 rounded-2xl border border-amber-500/50 bg-slate-800 text-center text-amber-300 cursor-pointer text-xs font-bold">{t.idFront}<input id="idF" type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,setIdFront)} className="hidden"/></label>
              <label htmlFor="idB" className="p-4 rounded-2xl border border-amber-500/50 bg-slate-800 text-center text-amber-300 cursor-pointer text-xs font-bold">{t.idBack}<input id="idB" type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,setIdBack)} className="hidden"/></label>
            </div>
            {idFront&&(<button onClick={exportId} disabled={loading} className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold">{loading?"...":t.exportPdf}</button>)}
          </div>
        )}
        {activeModal==="ocr"&&(<div className="space-y-3"><label className="block p-5 rounded-2xl border border-purple-500/50 text-center text-purple-300 cursor-pointer text-xs font-bold">OCR<input type="file" accept="image/*" onChange={e=>readFiles(e.target.files,doOcr)} className="hidden"/></label>{ocrResult&&<textarea readOnly value={ocrResult} className="w-full h-24 bg-slate-950 text-white p-2 rounded-xl text-xs"/>}</div>)}
        {activeModal==="sign"&&(<div className="space-y-3"><canvas ref={canvasRef} width={300} height={140} onTouchStart={()=>setIsDrawing(true)} onTouchEnd={()=>setIsDrawing(false)} onTouchMove={e=>{if(!isDrawing||!canvasRef.current)return;const r=canvasRef.current.getBoundingClientRect();const x=canvasRef.current.getContext("2d");if(x){x.lineWidth=3;x.lineTo(e.touches[0].clientX-r.left,e.touches[0].clientY-r.top);x.stroke();}}} className="w-full bg-white rounded-xl"/><button onClick={saveSign} className="w-full py-3 rounded-xl bg-orange-500 text-white font-bold">{t.exportPdf}</button></div>)}
        {activeModal==="merge"&&(<label className="block p-5 rounded-2xl border border-rose-500/50 text-center text-rose-300 cursor-pointer text-xs font-bold">Select 2+ PDFs<input type="file" accept="application/pdf" multiple onChange={runMerge} className="hidden"/></label>)}
        {activeModal==="qr"&&(<div className="space-y-3"><input value={qrInput} onChange={e=>setQrInput(e.target.value)} className="w-full p-2 rounded-xl bg-slate-800 text-white text-xs"/><button onClick={async()=>setQrDataUrl(await QRCode.toDataURL(qrInput))} className="w-full py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold">Generate QR</button>{qrDataUrl&&<img src={qrDataUrl} className="w-32 h-32 mx-auto bg-white p-2 rounded-xl"/>}</div>)}
        {activeModal==="pro"&&(<button onClick={async()=>{await onUnlockPro();onClose();}} className="w-full py-3 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center gap-2"><Crown className="w-5 h-5"/>{t.upgradePro}</button>)}
      </div>
    </div>
  );
}`;

fs.mkdirSync("src/components",{recursive:true});
fs.writeFileSync("src/components/VibeScanModals.tsx",modalCode,"utf8");

if(fs.existsSync("android")){
  const pkg="android/app/src/main/java/com/vibecore/vibescanpro";
  fs.mkdirSync(pkg,{recursive:true});
  fs.writeFileSync(pkg+"/MainActivity.java",`package com.vibecore.vibescanpro;
import android.os.*;import android.util.Base64;import android.webkit.*;import android.widget.Toast;import java.io.*;import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
  @Override public void onStart() {
    super.onStart();
    if(getBridge()!=null && getBridge().getWebView()!=null){
      getBridge().getWebView().addJavascriptInterface(new Object(){
        @JavascriptInterface public void saveBase64File(String u,String f,String m){
          try{
