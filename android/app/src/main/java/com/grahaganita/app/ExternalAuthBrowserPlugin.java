package com.grahaganita.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ExternalAuthBrowser")
public class ExternalAuthBrowserPlugin extends Plugin {

    @PluginMethod
    public void openUrl(PluginCall call) {
        String urlString = call.getString("url");
        if (urlString == null || urlString.trim().isEmpty()) {
            call.reject("URL is required");
            return;
        }

        Uri uri;
        try {
            uri = Uri.parse(urlString);
        } catch (Exception ex) {
            call.reject("Invalid URL");
            return;
        }

        // Launch full external Chrome (not Chrome Custom Tabs) so Firebase OAuth popups
        // retain window.opener/window.close() cleanly and deep-link back via singleTask.
        Intent chromeIntent = new Intent(Intent.ACTION_VIEW, uri);
        chromeIntent.addCategory(Intent.CATEGORY_BROWSABLE);
        chromeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        chromeIntent.setPackage("com.android.chrome");

        try {
            getContext().startActivity(chromeIntent);
            call.resolve();
            return;
        } catch (ActivityNotFoundException ignored) {
            // Fall through to default system browser
        }

        Intent fallbackIntent = new Intent(Intent.ACTION_VIEW, uri);
        fallbackIntent.addCategory(Intent.CATEGORY_BROWSABLE);
        fallbackIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(fallbackIntent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("No browser available to complete sign-in");
        }
    }
}
