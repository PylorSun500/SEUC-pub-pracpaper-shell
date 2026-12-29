package com.pylorsun.shuati;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    @PluginMethod
    public void installApk(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("missing url");
            return;
        }

        new Thread(() -> {
            try {
                File apk = download(url);
                getActivity().runOnUiThread(() -> {
                    try {
                        openInstaller(apk);
                        call.resolve();
                    } catch (Exception error) {
                        call.reject(error.getMessage() == null ? "install failed" : error.getMessage());
                    }
                });
            } catch (Exception error) {
                call.reject(error.getMessage() == null ? "download failed" : error.getMessage());
            }
        }).start();
    }

    private File download(String source) throws Exception {
        HttpURLConnection connection = open(source);
        int status = connection.getResponseCode();
        int hops = 0;
        while (status >= 300 && status < 400 && hops < 5) {
            String next = connection.getHeaderField("Location");
            connection.disconnect();
            if (next == null) throw new Exception("redirect missing");
            connection = open(next);
            status = connection.getResponseCode();
            hops += 1;
        }
        if (status < 200 || status >= 300) {
            connection.disconnect();
            throw new Exception("download failed");
        }

        File apk = new File(getContext().getCacheDir(), "update.apk");
        try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(apk)) {
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
            }
        } finally {
            connection.disconnect();
        }
        return apk;
    }

    private HttpURLConnection open(String source) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(source).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(60000);
        connection.setRequestProperty("Accept", "application/octet-stream");
        connection.connect();
        return connection;
    }

    private void openInstaller(File apk) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
            settings.setData(Uri.parse("package:" + getContext().getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settings);
        }

        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
    }
}
