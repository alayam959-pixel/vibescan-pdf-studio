const fs = require("fs");
if (fs.existsSync("src/components/VibeScanModals.tsx")) {
  let m = fs.readFileSync("src/components/VibeScanModals.tsx", "utf8");
  m = m.replace(/accept="image\/\*"/g, 'accept="image/*" capture="environment"');
  fs.writeFileSync("src/components/VibeScanModals.tsx", m);
}
if (fs.existsSync("src/routes/index.tsx")) {
  let idx = fs.readFileSync("src/routes/index.tsx", "utf8");
  idx = idx.replace(/href=\{doc\.pdfDataUrl\}/g, 'href="#" onClick={(e)=>{e.preventDefault();if(doc.pdfDataUrl){const w=window;if(w.AndroidDownloader){w.AndroidDownloader.saveBase64File(doc.pdfDataUrl,doc.title,"application/pdf");}else{const a=document.createElement("a");a.href=doc.pdfDataUrl;a.download=doc.title;a.click();}}}}');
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
  
