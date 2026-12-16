package ru.mgua.student.community;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.FrameLayout;

public class MainActivity extends Activity {
    private WebView app;
    private static final String LOCAL = "file:///android_asset/index.html";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        FrameLayout root = new FrameLayout(this);
        app = new WebView(this);
        WebSettings settings = app.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        app.setWebChromeClient(new WebChromeClient());
        app.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.equals(LOCAL)) return false;
                if (url.startsWith("https://")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                    catch (android.content.ActivityNotFoundException ignored) {}
                }
                return true;
            }
        });
        root.addView(app);
        setContentView(root);
        app.loadUrl(LOCAL);
    }

    @Override public void onBackPressed() {
        app.evaluateJavascript("window.handleAppBack && window.handleAppBack()", handled -> {
            if (!"true".equals(handled) && !isDestroyed()) super.onBackPressed();
        });
    }

    @Override protected void onDestroy() {
        app.destroy();
        super.onDestroy();
    }
}
