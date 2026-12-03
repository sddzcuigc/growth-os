package app.growthos.forest;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;

public final class ForestActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PATH = "/forest/";
    private static final int IMPORT = 1, EXPORT = 2;
    private ValueCallback<Uri[]> importResult;
    private String exportData;
    private WebView web;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Backup(), "ForestNativeBackup");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !local(request.getUrl());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!local(url) || !"GET".equals(request.getMethod())) return missing();
                String name = url.getPath().substring(PATH.length());
                if (name.isEmpty()) name = "index.html";
                if (!name.matches("[A-Za-z0-9_./-]+") || name.contains("..")) return missing();
                try {
                    if ("runtime-config.js".equals(name)) {
                        byte[] runtime = "window.FOREST_RUNTIME={offline:true,label:'Android'};".getBytes(StandardCharsets.UTF_8);
                    return new WebResourceResponse("application/javascript", "UTF-8", new ByteArrayInputStream(runtime));
                    }
                    var stream = getAssets().open("forest/" + name);
                    var headers = new HashMap<String,String>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'");
                    return new WebResourceResponse(mime(name), "UTF-8", 200, "OK", headers, stream);
                } catch (IOException error) {
                    return missing();
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
                if (importResult != null) importResult.onReceiveValue(null);
                importResult = result;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json");
                try { startActivityForResult(intent, IMPORT); return true; }
                catch (RuntimeException ex) { importResult = null; return false; }
            }
        });
        setContentView(web);
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web.loadUrl("https://" + HOST + PATH);
    }

    private static boolean local(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost()) && url.getPath() != null && url.getPath().startsWith(PATH);
    }

    private static String mime(String name) {
        if (name.endsWith(".js") || name.endsWith(".mjs")) return "application/javascript";
        if (name.endsWith(".css")) return "text/css";
        if (name.endsWith(".json") || name.endsWith(".webmanifest")) return "application/json";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".webp")) return "image/webp";
        return "text/html";
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
    }

    public final class Backup {
        @JavascriptInterface public void save(String name, String data) {
            if (data == null || data.length() > 4_000_000) return;
            runOnUiThread(() -> {
                if (exportData != null) return;
                exportData = data;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, "growth-forest-backup.json");
                try { startActivityForResult(intent, EXPORT); }
                catch (RuntimeException error) { exportData = null; }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (request == IMPORT && importResult != null) {
            importResult.onReceiveValue(uri == null ? null : new Uri[]{ uri });
            importResult = null;
        }
        if (request == EXPORT) {
            String data = exportData;
            exportData = null;
            if (uri == null || data == null) return;
            try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new IOException();
                output.write(data.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, "备份已保存", Toast.LENGTH_SHORT).show();
            } catch (IOException error) {
                Toast.makeText(this, "备份保存失败", Toast.LENGTH_SHORT).show();
            }
        }
    }
}
