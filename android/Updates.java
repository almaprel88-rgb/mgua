package ru.mgua.student.community;

import android.app.*;
import android.content.*;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Log;
import android.widget.Toast;
import org.json.*;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

public class Updates extends Application implements Application.ActivityLifecycleCallbacks {
    private static final String REPO = "almaprel88-rgb/mgua";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private Activity active;
    private SharedPreferences prefs;
    private DownloadManager manager;
    private long lastCheck;
    private boolean offered;

    public void onCreate() {
        super.onCreate();
        prefs = getSharedPreferences("release-download", MODE_PRIVATE);
        manager = (DownloadManager)getSystemService(DOWNLOAD_SERVICE);
        registerActivityLifecycleCallbacks(this);
    }
    public void onActivityResumed(Activity a) {
        active = a;
        worker.execute(() -> inspect());
    }
    public void onActivityPaused(Activity a) { if (active == a) active = null; }
    public void onActivityCreated(Activity a, Bundle b) {}
    public void onActivityStarted(Activity a) {}
    public void onActivityStopped(Activity a) {}
    public void onActivitySaveInstanceState(Activity a, Bundle b) {}
    public void onActivityDestroyed(Activity a) {}

    private void later() {
        main.removeCallbacks(recheck);
        main.postDelayed(recheck, 3000);
    }
    private final Runnable recheck = () -> { if (active != null) worker.execute(() -> inspect()); };
    private void forget(long id) {
        prefs.edit().clear().commit();
        if (id >= 0) manager.remove(id);
    }
    private void inspect() {
        try {
            long id = prefs.getLong("id", -1);
            if (id < 0) {
                long now = SystemClock.elapsedRealtime();
                if (lastCheck != 0 && now-lastCheck < 1800000) return;
                lastCheck = now;
                checkRelease();
                return;
            }
            PackageInfo own = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (own.versionCode >= prefs.getInt("code", 0)) { forget(id); lastCheck=0; return; }
            try (Cursor c = manager.query(new DownloadManager.Query().setFilterById(id))) {
                if (!c.moveToFirst()) { forget(id); return; }
                int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                if (status == DownloadManager.STATUS_FAILED) { forget(id); return; }
                if (status != DownloadManager.STATUS_SUCCESSFUL) { later(); return; }
            }
            if (offered) return;
            Uri uri = manager.getUriForDownloadedFile(id);
            if (uri == null) { forget(id); return; }
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                byte[] buf = new byte[32768]; int n;
                while ((n=in.read(buf)) != -1) md.update(buf,0,n);
            }
            StringBuilder hex = new StringBuilder("sha256:");
            for (byte b : md.digest()) hex.append(String.format(Locale.ROOT,"%02x",b & 255));
            if (!hex.toString().equals(prefs.getString("digest",""))) { forget(id); return; }
            main.post(() -> offer(uri));
        } catch (Exception e) { Log.w("MGUA", "Update check unavailable", e); }
    }
    private void offer(Uri uri) {
        Activity a=active;
        if (a == null || offered || a.isFinishing()) return;
        offered=true;
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(a).setTitle("Обновление МГЮА скачано")
                .setMessage("Разрешите установку обновлений для МГЮА в настройках Android.")
                .setNegativeButton("Позже",null)
                .setPositiveButton("Открыть настройки",(d,w) -> {
                    offered=false;
                    a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));
                }).show();
            return;
        }
        try {
            a.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        } catch (ActivityNotFoundException e) { Toast.makeText(a,"Установщик APK недоступен",Toast.LENGTH_LONG).show(); }
    }
    private void checkRelease() throws Exception {
        HttpURLConnection conn=(HttpURLConnection)new URL("https://api.github.com/repos/"+REPO+"/releases/latest").openConnection();
        conn.setConnectTimeout(5000); conn.setReadTimeout(7000); conn.setInstanceFollowRedirects(false);
        conn.setRequestProperty("User-Agent","MGUA-Android");
        StringBuilder data=new StringBuilder();
        try {
            if (conn.getResponseCode()!=200) return;
            try (BufferedReader r=new BufferedReader(new InputStreamReader(conn.getInputStream(),"UTF-8"))) {
                String line;
                while((line=r.readLine())!=null) { data.append(line); if(data.length()>1048576) return; }
            }
        } finally { conn.disconnect(); }
        JSONObject rel=new JSONObject(data.toString());
        String tag=rel.getString("tag_name");
        if(rel.optBoolean("draft") || rel.optBoolean("prerelease") || !tag.matches("v[0-9]{1,3}\\.[0-9]{1,2}\\.[0-9]{1,2}")) return;
        String[] parts=tag.substring(1).split("\\.");
        int code=Integer.parseInt(parts[0])*10000+Integer.parseInt(parts[1])*100+Integer.parseInt(parts[2]);
        if(code<=getPackageManager().getPackageInfo(getPackageName(),0).versionCode) return;
        String url="https://github.com/"+REPO+"/releases/download/"+tag+"/IPPU.apk";
        JSONArray assets=rel.getJSONArray("assets");
        for(int i=0;i<assets.length();i++) {
            JSONObject asset=assets.getJSONObject(i);
            if(!"IPPU.apk".equals(asset.optString("name")) || !url.equals(asset.optString("browser_download_url"))) continue;
            String digest=asset.optString("digest");
            if(!digest.matches("sha256:[0-9a-f]{64}") || asset.optLong("size")<=0 || asset.optLong("size")>157286400) return;
            DownloadManager.Request req=new DownloadManager.Request(Uri.parse(url));
            req.setTitle("Обновление МГЮА "+tag);
            req.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "MGUA-"+code+"-"+System.currentTimeMillis()+".apk");
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
            long id=manager.enqueue(req);
            prefs.edit().putLong("id",id).putInt("code",code).putString("digest",digest).commit();
            later(); return;
        }
    }
}