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
                          <label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-amber-500/50 bg-slate-800/50 cursor-pointer text-amber-200"><Camera className="w-7 h-7 text-amber-400 mb-1"/><span className="text-xs font-bold">{idBack?"Back OK":t.backSide}</span><input type="file" accept="image/*" capture="environment" onChange={e=>readFiles(e.target.files,u=>setIdBack(u))} className="hidden"/></label>
            </div>
            {idFront&&(<button onClick={exportId} disabled={loading} className="w-full py-3.5 rounded-2xl bg-amber-400 text-slate-950 font-extrabold text-sm">{loading?"...":t.exportPdf}</button>)}
          </div>
        )}
        {activeModal==="ocr"&&(<div className="space-y-4"><label className="flex flex-col items-center p-5 rounded-2xl border-2 border-dashed border-sky-500/50 bg-slate-800/50 cursor-pointer text-sky-200"><Wand2 className="w-7 h-7 text-sky-400 mb-1"/><span className="text-xs font-bold">{t.ocrExtract}</span><input type="file" accept="image/*" onChange={e=>readFiles(e.target.files,u=>doOcr(u))} className="hidden"/></label>{loading&&<p className="text-xs text-center text-sky-300">Extracting...</p>}{ocrResult&&(<div className="space-y-2"><textarea value={ocrResult} readOnly rows={5} className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-xs text-slate-100"/><button onClick={()=>{navigator.clipboard.writeText(ocrResult);setCopied(true);}} className="w-full py-2.5 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1">{copied?<Check className="w-4 h-4"/>:<Copy className="w-4 h-4"/>}{copied?"Copied":"Copy Text"}</button></div>)}</div>)}
        {activeModal==="sign"&&(<div className="space-y-3"><canvas ref={canvasRef} width={340} height={160} onMouseDown={onDown} onMouseMove={onMove} onMouseUp={()=>setIsDrawing(false)} onTouchStart={onDown} onTouchMove={onMove} onTouchEnd={()=>setIsDrawing(false)} className="w-full h-40 bg-white rounded-2xl touch-none"/><div className="flex gap-2"><button onClick={()=>{const c=canvasRef.current;c?.getContext("2d")?.clearRect(0,0,c.width,c.height);}} className="flex-1 py-3 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold">Clear</button><button onClick={saveSign} className="flex-1 py-3 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold">{t.exportPdf}</button></div></div>)}
        {activeModal==="merge"&&(<label className="flex flex-col items-center p-6 rounded-2xl border-2 border-dashed border-purple-500/50 bg-slate-800/50 cursor-pointer text-purple-200"><Layers className="w-8 h-8 text-purple-400 mb-2"/><span className="text-xs font-bold">{loading?"...":t.mergePdf} (2+ PDF)</span><input type="file" accept="application/pdf" multiple onChange={runMerge} className="hidden"/></label>)}
        {activeModal==="qr"&&(<div className="space-y-4"><div className="flex gap-2"><input value={qrInput} onChange={e=>setQrInput(e.target.value)} className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"/><button onClick={async()=>setQrDataUrl(await QRCode.toDataURL(qrInput,{width:240}))} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold">QR</button></div>{qrDataUrl&&<img src={qrDataUrl} className="w-36 h-36 mx-auto rounded-xl bg-white p-2"/>}<label className="flex items-center justify-center p-3 rounded-xl bg-slate-800 text-xs font-bold text-emerald-300 cursor-pointer">Scan QR Image<input type="file" accept="image/*" onChange={e=>readFiles(e.target.files,u=>doQr(u))} className="hidden"/></label>{qrScanned&&<p className="p-3 rounded-xl bg-slate-950 text-xs text-emerald-300 break-all">{qrScanned}</p>}</div>)}
        {activeModal==="pro"&&(<div className="space-y-4 text-center"><Crown className="w-12 h-12 text-amber-400 mx-auto"/><h4 className="font-extrabold text-lg text-amber-300">{t.proTitle}</h4><button onClick={async()=>{await onUnlockPro();onClose();}} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-extrabold text-sm">{t.proCta}</button></div>)}
      </div>
    </div>
  );
}`;

fs.writeFileSync("src/components/VibeScanModals.tsx", modalCode);

if (fs.existsSync("src/routes/index.tsx")) {
  let idx = fs.readFileSync("src/routes/index.tsx", "utf8");
  idx = idx.replace(/href=\{doc\.pdfDataUrl\}/g, 'href="#" onClick={(e)=>{e.preventDefault();if(doc.pdfDataUrl){const w=window as any;if(w.AndroidDownloader){w.AndroidDownloader.saveBase64File(doc.pdfDataUrl,doc.title,"application/pdf");}else{const a=document.createElement("a");a.href=doc.pdfDataUrl;a.download=doc.title;a.click();}}}}');
  fs.writeFileSync("src/routes/index.tsx", idx);
}
if (fs.existsSync("android/app/src/main/AndroidManifest.xml")) {
  let man = fs.readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
  if (!man.includes("android.permission.CAMERA")) {
    man = man.replace("<application", '<uses-permission android:name="android.permission.CAMERA" />\n    <application');
    fs.writeFileSync("android/app/src/main/AndroidManifest.xml", man);
  }
}
const pkgDir = "android/app/src/main/java/com/vibecore/vibescanpro";
if (fs.existsSync("android")) {
  fs.mkdirSync(pkgDir, { recursive: true });
  fs.writeFileSync(pkgDir + "/MainActivity.java", `package com.vibecore.vibescanpro;
import android.Manifest;import android.content.pm.PackageManager;import android.os.Bundle;import android.os.Environment;import android.util.Base64;import android.webkit.JavascriptInterface;import android.widget.Toast;import androidx.core.app.ActivityCompat;import androidx.core.content.ContextCompat;import com.getcapacitor.BridgeActivity;import java.io.File;import java.io.FileOutputStream;
public class MainActivity extends BridgeActivity {
  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA}, 101);
    getBridge().getWebView().addJavascriptInterface(new Object() {
      @JavascriptInterface public void saveBase64File(String u, String f, String m) {
        try {
          byte[] bytes = Base64.decode(u.contains(",") ? u.split(",")[1] : u, Base64.DEFAULT);
          File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "VibeScan");
          if (!d.exists()) d.mkdirs();
          FileOutputStream fos = new FileOutputStream(new File(d, f)); fos.write(bytes); fos.close();
          runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved: Download/VibeScan/" + f, Toast.LENGTH_LONG).show());
        } catch (Exception e) { runOnUiThread(() -> Toast.makeText(MainActivity.this, "Error: " + e.getMessage(), Toast.LENGTH_LONG).show()); }
      }
    }, "AndroidDownloader");
  }
}`);
}
