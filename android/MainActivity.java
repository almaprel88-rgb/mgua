package ru.mgua.student.community;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.*;
import android.view.View;
import android.view.ViewGroup;
import java.io.*;
import org.json.*;

public class MainActivity extends Activity {
    private WebView app, portal, timetable;
    private LinearLayout login;
    private String parser;
    private static final String BASE = "https://lk.msal.ru/";
    private static final String LOCAL = "file:///android_asset/index.html";

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(android.view.Window.FEATURE_NO_TITLE);
        try (InputStream in = getAssets().open("journal.js")) {
            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bytes.write(buf,0,n);
            parser = bytes.toString("UTF-8");
        } catch (IOException e) { throw new IllegalStateException(e); }
        FrameLayout root = new FrameLayout(this);
        app = browser();
        app.setWebChromeClient(new WebChromeClient());
        app.addJavascriptInterface(new Host(), "MguaHost");
        app.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.equals(LOCAL)) return false;
                if (url.startsWith("https://")) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url))); }
                    catch (android.content.ActivityNotFoundException ignored) {}
                }
                return true;
            }
        });
        root.addView(app);
        login = new LinearLayout(this);
        login.setOrientation(LinearLayout.VERTICAL);
        login.setBackgroundColor(Color.WHITE);
        Button back = new Button(this);
        back.setText("‹  Вернуться в МГЮА");
        back.setOnClickListener(v -> closeLogin());
        login.addView(back);
        portal = browser();
        WebViewClient siteClient = new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !url.startsWith("https://");
            }
        };
        portal.setWebViewClient(siteClient);
        timetable = browser();
        timetable.setWebViewClient(siteClient);
        timetable.setVisibility(View.INVISIBLE);
        root.addView(timetable);
        login.addView(portal,new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,0,1));
        root.addView(login);
        login.setVisibility(View.INVISIBLE);
        setContentView(root);
        app.loadUrl(LOCAL);
    }
    private WebView browser() {
        WebView view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        return view;
    }
    private void closeLogin() {
        login.setVisibility(View.INVISIBLE);
        app.evaluateJavascript("window.campusClosed()",null);
    }
    @Override public void onBackPressed() {
        if (login.getVisibility()==View.VISIBLE) closeLogin();
        else app.evaluateJavascript("window.handleAppBack && window.handleAppBack()", handled -> {
            if (!"true".equals(handled) && !isDestroyed()) super.onBackPressed();
        });
    }
    public final class Host {
        @JavascriptInterface public void postMessage(String command) {
            runOnUiThread(() -> handle(command));
        }
    }
    private void handle(String command) {
        if (isFinishing() || isDestroyed() || !LOCAL.equals(app.getUrl())) return;
        switch (command) {
            case "info":
                timetable.loadUrl(BASE+"info");
                break;
            case "parallel":
                timetable.loadUrl(BASE+"schedule");
                break;
            case "login":
                login.setVisibility(View.VISIBLE);
                portal.loadUrl(BASE+"progress");
                break;
            case "progress": case "schedule": case "profile":
                login.setVisibility(View.INVISIBLE);
                portal.loadUrl(BASE+("profile".equals(command) ? "info" : command));
                break;
            case "hide": case "close":
                CookieManager.getInstance().flush();
                login.setVisibility(View.INVISIBLE);
                if ("close".equals(command)) {
                    portal.loadUrl("about:blank");
                    timetable.loadUrl("about:blank");
                }
                break;
            default:
                if (!command.matches("(read|timetable):[0-9]+")) return;
                String id=command.substring(command.indexOf(':')+1);
                WebView page=command.startsWith("timetable:") ? timetable : portal;
                String url=page.getUrl();
                if (url == null || !url.startsWith(BASE)) {
                    deliver(id,JSONObject.quote("{\"kind\":\"login\"}"));
                } else {
                    page.evaluateJavascript(parser, result -> deliver(id,result));
                }
        }
    }
    private void deliver(String id,String result) {
        if (!isDestroyed() && LOCAL.equals(app.getUrl()))
            app.evaluateJavascript("window.campusResult("+id+","+result+")",null);
    }
    @Override protected void onDestroy() {
        app.destroy();
        portal.destroy();
        timetable.destroy();
        super.onDestroy();
    }
}