package com.studio5.app.ts;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.webkit.WebViewCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

@CapacitorPlugin(name = "Studio5Spike")
public class Studio5SpikePlugin extends Plugin {

    private static final int IMPORT_LIMIT_BYTES = 8 * 1024 * 1024;

    private boolean pickerOpen;
    private long pausedAt = -1;
    private boolean pickerAtPause;
    private boolean screenOff;
    private final BroadcastReceiver screenEvents = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) {
                screenOff = true;
            }
        }
    };

    @Override
    public void load() {
        ContextCompat.registerReceiver(
            getContext(), screenEvents, new IntentFilter(Intent.ACTION_SCREEN_OFF), ContextCompat.RECEIVER_NOT_EXPORTED
        );
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(screenEvents);
    }

    @Override
    protected void handleOnPause() {
        pausedAt = SystemClock.elapsedRealtime();
        pickerAtPause = pickerOpen;
    }

    @Override
    protected void handleOnResume() {
        if (pausedAt < 0) return;

        JSObject event = new JSObject();
        event.put("elapsedMs", SystemClock.elapsedRealtime() - pausedAt);
        event.put("picker", pickerAtPause);
        event.put("screenOff", screenOff);
        pausedAt = -1;
        screenOff = false;
        notifyListeners("foreground", event);
    }

    @PluginMethod
    public void deviceInfo(PluginCall call) {
        PackageInfo webView = WebViewCompat.getCurrentWebViewPackage(getContext());
        JSObject info = new JSObject();
        info.put("android", Build.VERSION.RELEASE);
        info.put("api", Build.VERSION.SDK_INT);
        info.put("model", Build.MANUFACTURER + " " + Build.MODEL);
        info.put("webView", webView == null ? "?" : webView.packageName + " " + webView.versionName);
        info.put("importLimit", IMPORT_LIMIT_BYTES);
        call.resolve(info);
    }

    @PluginMethod
    public void openDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startPicker(call, intent, "onOpen");
    }

    @PluginMethod
    public void saveDocument(PluginCall call) {
        if (call.getString("text") == null) {
            call.reject("Document text is required", "INVALID_DOCUMENT");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, "studio5-spike.json");
        startPicker(call, intent, "onSave");
    }

    private void startPicker(PluginCall call, Intent intent, String callback) {
        getBridge().executeOnMainThread(() -> {
            if (pickerOpen) {
                call.reject("The document picker is busy", "PICKER_BUSY");
                return;
            }
            pickerOpen = true;
            try {
                startActivityForResult(call, intent, callback);
            } catch (RuntimeException error) {
                pickerOpen = false;
                call.reject("Could not start document picker", "PICKER_FAILED", error);
            }
        });
    }

    private Uri documentUri(PluginCall call, ActivityResult result) {
        pickerOpen = false;
        if (call == null) return null;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.resolve(status("canceled"));
            return null;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            call.reject("The picker did not return a document", "PICKER_FAILED");
            return null;
        }
        return uri;
    }

    @ActivityCallback
    private void onOpen(PluginCall call, ActivityResult result) {
        Uri uri = documentUri(call, result);
        if (uri == null) return;
        getBridge().execute(() -> {
            try {
                byte[] bytes = read(uri, IMPORT_LIMIT_BYTES);
                String text = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes)).toString();
                JSObject response = status("opened");
                response.put("text", text);
                response.put("bytes", bytes.length);
                call.resolve(response);
            } catch (DocumentTooLarge error) {
                call.reject("Document exceeds the 8 MiB limit", "DOCUMENT_TOO_LARGE", error);
            } catch (IOException | RuntimeException error) {
                call.reject("Could not read the UTF-8 document", "READ_FAILED", error);
            }
        });
    }

    @ActivityCallback
    private void onSave(PluginCall call, ActivityResult result) {
        Uri uri = documentUri(call, result);
        if (uri == null) return;
        getBridge().execute(() -> {
            try {
                byte[] bytes = call.getString("text").getBytes(StandardCharsets.UTF_8);
                write(uri, bytes);
                if (!Arrays.equals(bytes, read(uri, bytes.length))) {
                    throw new IOException("The saved bytes differ from the requested document");
                }
                JSObject response = status("saved");
                response.put("bytes", bytes.length);
                call.resolve(response);
            } catch (IOException | RuntimeException error) {
                // ACTION_CREATE_DOCUMENT grants a new document. Try to remove an incomplete write.
                try {
                    DocumentsContract.deleteDocument(getContext().getContentResolver(), uri);
                } catch (IOException | RuntimeException ignored) {
                    // Some document providers do not support deletion.
                }
                call.reject("Could not save and verify the document", "WRITE_FAILED", error);
            }
        });
    }

    private byte[] read(Uri uri, int limit) throws IOException {
        try (InputStream stream = getContext().getContentResolver().openInputStream(uri)) {
            if (stream == null) throw new IOException("No readable document stream");

            ByteArrayOutputStream bytes = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int count;
            while ((count = stream.read(chunk)) != -1) {
                if (count > limit - bytes.size()) throw new DocumentTooLarge();
                bytes.write(chunk, 0, count);
            }
            return bytes.toByteArray();
        }
    }

    private void write(Uri uri, byte[] bytes) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        try (OutputStream stream = resolver.openOutputStream(uri, "wt")) {
            if (stream == null) throw new IOException("No writable document stream");
            stream.write(bytes);
            stream.flush();
        }
    }

    private static JSObject status(String value) {
        JSObject response = new JSObject();
        response.put("status", value);
        return response;
    }

    private static class DocumentTooLarge extends IOException {}
}
