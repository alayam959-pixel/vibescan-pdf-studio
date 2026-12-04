const fs = require("fs");
if(fs.existsSync("android")){
  let man=fs.readFileSync("android/app/src/main/AndroidManifest.xml","utf8");
  if(!man.includes("CAMERA")){
    man=man.replace("<application",'<uses-permission android:name="android.permission.CAMERA"/><uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE"/><application');
    fs.writeFileSync("android/app/src/main/AndroidManifest.xml",man);
  }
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
            byte[] bytes=Base64.decode(u.split(",")[1],Base64.DEFAULT);
            File d=new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),"VibeScan");
            if(!d.exists())d.mkdirs();
            FileOutputStream fos=new FileOutputStream(new File(d,f));fos.write(bytes);fos.close();
            runOnUiThread(()->Toast.makeText(MainActivity.this,"Saved: Download/VibeScan/"+f,Toast.LENGTH_LONG).show());
          }catch(Exception e){runOnUiThread(()->Toast.makeText(MainActivity.this,"Error: "+e.getMessage(),Toast.LENGTH_LONG).show());}
        }
      },"AndroidDownloader");
    }
  }
}`);
}
console.log("ANDROID_OK");
