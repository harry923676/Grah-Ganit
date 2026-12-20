package com.grahaganita.app;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException;
import java.security.MessageDigest;
import java.util.concurrent.Executor;

/**
 * Native in-app Google Sign-In using AndroidX Credential Manager.
 * Shows the system Google account picker bottom sheet directly over the app
 * without opening Chrome or any external web page.
 */
@CapacitorPlugin(name = "NativeGoogleAuth")
public class NativeGoogleAuthPlugin extends Plugin {

    private String computeSha1Fingerprint(Activity activity) {
        try {
            PackageManager pm = activity.getPackageManager();
            String pkg = activity.getPackageName();
            Signature[] signatures;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (info.signingInfo == null) return "";
                signatures = info.signingInfo.hasMultipleSigners()
                    ? info.signingInfo.getApkContentsSigners()
                    : info.signingInfo.getSigningCertificateHistory();
            } else {
                @SuppressWarnings("deprecation")
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                signatures = info.signatures;
            }
            if (signatures == null || signatures.length == 0) return "";
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] digest = md.digest(signatures[0].toByteArray());
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < digest.length; i++) {
                if (i > 0) sb.append(':');
                sb.append(String.format("%02X", digest[i]));
            }
            return sb.toString();
        } catch (Exception ignored) {
            return "";
        }
    }

    private JSObject buildErrorResult(Activity activity, String code, String message) {
        JSObject obj = new JSObject();
        obj.put("ok", false);
        obj.put("code", code);
        obj.put("message", message != null ? message : "Unable to complete Google sign-in.");
        obj.put("packageName", activity != null ? activity.getPackageName() : "com.grahaganita.app");
        obj.put("sha1", activity != null ? computeSha1Fingerprint(activity) : "");
        return obj;
    }

    @PluginMethod
    public void getAppIdentity(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity unavailable");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("packageName", activity.getPackageName());
        ret.put("sha1", computeSha1Fingerprint(activity));
        call.resolve(ret);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        final String rawClientId = call.getString("serverClientId");
        final String serverClientId = rawClientId != null ? rawClientId.trim() : "";
        final Activity activity = getActivity();

        if (activity == null) {
            call.resolve(buildErrorResult(null, "UNAVAILABLE", "Android activity is not available."));
            return;
        }
        if (serverClientId.isEmpty()) {
            call.resolve(buildErrorResult(activity, "CONFIG_ERROR", "Missing Google OAuth Web Client ID."));
            return;
        }

        activity.runOnUiThread(() -> {
            try {
                CredentialManager credentialManager = CredentialManager.create(activity);
                GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                    .setServerClientId(serverClientId)
                    .setFilterByAuthorizedAccounts(false)
                    .setAutoSelectEnabled(false)
                    .build();

                GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(googleIdOption)
                    .build();

                Executor executor = ContextCompat.getMainExecutor(activity);
                credentialManager.getCredentialAsync(
                    activity,
                    request,
                    null,
                    executor,
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse result) {
                            Credential credential = result.getCredential();
                            if (credential instanceof CustomCredential) {
                                CustomCredential custom = (CustomCredential) credential;
                                if (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(custom.getType())) {
                                    try {
                                        GoogleIdTokenCredential tokenCred =
                                            GoogleIdTokenCredential.createFrom(custom.getData());
                                        JSObject ret = new JSObject();
                                        ret.put("ok", true);
                                        ret.put("idToken", tokenCred.getIdToken());
                                        ret.put("email", tokenCred.getId());
                                        if (tokenCred.getDisplayName() != null) {
                                            ret.put("displayName", tokenCred.getDisplayName());
                                        }
                                        if (tokenCred.getProfilePictureUri() != null) {
                                            ret.put("photoUrl", tokenCred.getProfilePictureUri().toString());
                                        }
                                        call.resolve(ret);
                                        return;
                                    } catch (GoogleIdTokenParsingException ex) {
                                        call.resolve(buildErrorResult(
                                            activity,
                                            "CREDENTIAL_ERROR",
                                            "Received an invalid Google ID token."
                                        ));
                                        return;
                                    }
                                }
                            }
                            call.resolve(buildErrorResult(
                                activity,
                                "CREDENTIAL_ERROR",
                                "Unsupported credential returned by Android."
                            ));
                        }

                        @Override
                        public void onError(@NonNull GetCredentialException e) {
                            if (e instanceof GetCredentialCancellationException) {
                                call.resolve(buildErrorResult(activity, "CANCELLED", "Sign-in cancelled."));
                                return;
                            }
                            String msg = e.getMessage() != null ? e.getMessage() : "";
                            if (e instanceof NoCredentialException) {
                                call.resolve(buildErrorResult(
                                    activity,
                                    "NO_CREDENTIAL",
                                    msg.isEmpty()
                                        ? "No Google account available for in-app sign-in on this device."
                                        : msg
                                ));
                                return;
                            }
                            String lower = msg.toLowerCase();
                            boolean looksConfig = lower.contains("28444")
                                || lower.contains("developer console")
                                || lower.contains("not set up")
                                || lower.contains("reauth")
                                || lower.contains("sha")
                                || lower.contains("oauth");
                            call.resolve(buildErrorResult(
                                activity,
                                looksConfig ? "CONFIG_ERROR" : "CREDENTIAL_ERROR",
                                msg.isEmpty() ? "Google in-app sign-in failed." : msg
                            ));
                        }
                    }
                );
            } catch (Exception ex) {
                call.resolve(buildErrorResult(
                    activity,
                    "UNAVAILABLE",
                    ex.getMessage() != null ? ex.getMessage() : "Google Play services Credential Manager is unavailable."
                ));
            }
        });
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                CredentialManager credentialManager = CredentialManager.create(activity);
                credentialManager.clearCredentialStateAsync(
                    new ClearCredentialStateRequest(),
                    null,
                    ContextCompat.getMainExecutor(activity),
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override
                        public void onResult(Void result) {
                            call.resolve();
                        }

                        @Override
                        public void onError(@NonNull ClearCredentialException e) {
                            call.resolve();
                        }
                    }
                );
            } catch (Exception ignored) {
                call.resolve();
            }
        });
    }
}
