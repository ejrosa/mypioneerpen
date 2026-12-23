package com.ejrosamedia.pioneerpen;

import android.content.pm.PackageManager;
import android.content.pm.ProviderInfo;
import android.database.Cursor;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Reads As You Go Premium from a signature-protected content provider.
 * As You Go Android does not publish that provider yet. Until it does,
 * this plugin reports known=false so the website backup code can still unlock.
 *
 * Expected As You Go provider (same signing cert as PioneerPen):
 *   authority: com.ejrosa.asyougo.premium
 *   path: status
 *   columns: active (0/1), expiresAt (unix ms, 0 = no known end)
 *   permission: com.ejrosa.asyougo.permission.READ_PREMIUM (signature)
 */
@CapacitorPlugin(name = "PremiumStatus")
public class PremiumStatusPlugin extends Plugin {
    static final String ASYOUGO_PACKAGE = "com.ejrosa.asyougo";
    static final Uri STATUS_URI = Uri.parse("content://com.ejrosa.asyougo.premium/status");

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(readPremium());
    }

    private JSObject readPremium() {
        JSObject ret = new JSObject();
        ret.put("known", false);
        ret.put("premium", false);
        ret.put("expiresAt", 0);
        ret.put("source", "android-provider-missing");

        PackageManager pm = getContext().getPackageManager();
        ProviderInfo provider = pm.resolveContentProvider("com.ejrosa.asyougo.premium", 0);
        if (provider == null || !ASYOUGO_PACKAGE.equals(provider.packageName)) {
            return ret;
        }

        try {
            if (pm.checkSignatures(getContext().getPackageName(), ASYOUGO_PACKAGE)
                    != PackageManager.SIGNATURE_MATCH) {
                ret.put("source", "android-signature-mismatch");
                return ret;
            }
        } catch (Exception ignored) {
            ret.put("source", "android-signature-mismatch");
            return ret;
        }

        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(STATUS_URI, null, null, null, null);
            if (cursor == null || !cursor.moveToFirst()) {
                ret.put("known", true);
                ret.put("source", "android-provider-empty");
                return ret;
            }
            int activeIdx = cursor.getColumnIndex("active");
            int expIdx = cursor.getColumnIndex("expiresAt");
            boolean active = activeIdx >= 0 && cursor.getInt(activeIdx) == 1;
            long expiresAt = expIdx >= 0 ? cursor.getLong(expIdx) : 0;
            boolean premium = active && (expiresAt <= 0 || expiresAt > System.currentTimeMillis());
            ret.put("known", true);
            ret.put("premium", premium);
            ret.put("expiresAt", expiresAt);
            ret.put("source", "android-provider");
            return ret;
        } catch (SecurityException denied) {
            ret.put("source", "android-provider-denied");
            return ret;
        } catch (Exception ignored) {
            return ret;
        } finally {
            if (cursor != null) cursor.close();
        }
    }
}
