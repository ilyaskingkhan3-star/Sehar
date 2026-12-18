package com.urfi.assistant;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.text.TextUtils;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@CapacitorPlugin(
    name = "UrfiDeviceBridge",
    permissions = {
        @Permission(strings = { Manifest.permission.READ_CONTACTS }, alias = "contacts"),
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone"),
        @Permission(strings = { Manifest.permission.CAMERA }, alias = "camera")
    }
)
public class UrfiDeviceBridgePlugin extends Plugin {
    private AudioFocusRequest activeAudioFocusRequest = null;
    private AudioManager.OnAudioFocusChangeListener audioFocusListener = null;
    private volatile boolean torchEnabled = false;
    private volatile boolean torchCallbackRegistered = false;
    private String trackedTorchCameraId = null;

    @PluginMethod
    public void openWhatsApp(PluginCall call) {
        String rawPhone = call.getString("phoneNumber", "");
        String text = call.getString("text", "");
        String digits = rawPhone != null ? rawPhone.replaceAll("[^0-9]", "") : "";
        if (TextUtils.isEmpty(digits) || digits.length() < 7) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", "Valid phone number missing");
            call.resolve(ret);
            return;
        }

        try {
            String encoded = URLEncoder.encode(text != null ? text : "", StandardCharsets.UTF_8.toString());
            Uri uri = Uri.parse("https://api.whatsapp.com/send?phone=" + digits + "&text=" + encoded);
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            PackageManager pm = getContext().getPackageManager();
            String packageUsed = "browser";
            if (isPackageInstalled(pm, "com.whatsapp")) {
                intent.setPackage("com.whatsapp");
                packageUsed = "com.whatsapp";
            } else if (isPackageInstalled(pm, "com.whatsapp.w4b")) {
                intent.setPackage("com.whatsapp.w4b");
                packageUsed = "com.whatsapp.w4b";
            }

            if (intent.resolveActivity(pm) == null) {
                JSObject ret = new JSObject();
                ret.put("launched", false);
                ret.put("detail", "Is device par WhatsApp ya compatible handler install nahi mila.");
                call.resolve(ret);
                return;
            }

            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            ret.put("packageUsed", packageUsed);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void dialPhone(PluginCall call) {
        String phone = call.getString("phoneNumber", "");
        if (TextUtils.isEmpty(phone)) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", "Phone number missing");
            call.resolve(ret);
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_DIAL);
            intent.setData(Uri.parse("tel:" + phone));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);

            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void getInstalledApps(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
            mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> resolved = pm.queryIntentActivities(mainIntent, 0);

            JSArray arr = new JSArray();
            Set<String> seen = new HashSet<>();
            for (ResolveInfo ri : resolved) {
                if (ri == null || ri.activityInfo == null) continue;
                String pkg = ri.activityInfo.packageName;
                if (TextUtils.isEmpty(pkg) || seen.contains(pkg)) continue;
                seen.add(pkg);

                CharSequence labelSeq = ri.loadLabel(pm);
                String label = labelSeq != null ? labelSeq.toString().trim() : pkg;

                JSObject obj = new JSObject();
                obj.put("packageName", pkg);
                obj.put("label", label);
                arr.put(obj);
            }

            JSObject ret = new JSObject();
            ret.put("apps", arr);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("apps", new JSArray());
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    private Intent resolveSystemAppIntent(String appKey, PackageManager pm) {
        if (TextUtils.isEmpty(appKey)) return null;
        String k = appKey.toLowerCase(Locale.ROOT).trim();
        Intent candidate = null;

        if ("camera".equals(k) || k.contains("cam")) {
            candidate = new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA);
            if (candidate.resolveActivity(pm) == null) {
                candidate = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            }
        } else if ("clock".equals(k) || k.contains("alarm")) {
            candidate = new Intent(AlarmClock.ACTION_SHOW_ALARMS);
        } else if ("dialer".equals(k) || "phone".equals(k) || "phone dialer".equals(k)) {
            candidate = new Intent(Intent.ACTION_DIAL);
        } else if ("settings".equals(k) || "phone settings".equals(k) || "device settings".equals(k)) {
            candidate = new Intent(Settings.ACTION_SETTINGS);
        } else if ("calculator".equals(k) || "calc".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALCULATOR);
        } else if ("photos".equals(k) || "gallery".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_GALLERY);
        } else if ("messages".equals(k) || "sms".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MESSAGING);
        } else if ("calendar".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALENDAR);
        } else if ("contacts".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CONTACTS);
        } else if ("browser".equals(k) || "chrome".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER);
        } else if ("gmail".equals(k) || "email".equals(k) || "mail".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_EMAIL);
        } else if ("music".equals(k)) {
            candidate = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_MUSIC);
        } else if ("maps".equals(k) || "google maps".equals(k)) {
            candidate = new Intent(Intent.ACTION_VIEW, Uri.parse("geo:0,0"));
            candidate.setPackage("com.google.android.apps.maps");
            if (candidate.resolveActivity(pm) == null) {
                candidate.setPackage(null);
            }
        }

        if (candidate != null && candidate.resolveActivity(pm) != null) {
            return candidate;
        }
        return null;
    }

    @PluginMethod
    public void launchApp(PluginCall call) {
        String appId = call.getString("appId", "");
        String pkg = call.getString("packageName", "");
        String label = call.getString("appLabel", "App");
        String query = call.getString("query", "");
        JSArray altArray = call.getArray("alternatePackages");
        PackageManager pm = getContext().getPackageManager();
        String selfPkg = getContext().getPackageName();

        try {
            Intent launchIntent = null;
            String launchedPkg = null;
            String method = null;

            // 1. Primary explicit package intent
            if (!TextUtils.isEmpty(pkg)) {
                launchIntent = pm.getLaunchIntentForPackage(pkg);
                if (launchIntent != null) {
                    launchedPkg = pkg;
                    method = "package";
                }
            }

            // 2. Alternate OEM / Business package fallbacks
            if (launchIntent == null && altArray != null) {
                List<String> alts = new ArrayList<>();
                for (int i = 0; i < altArray.length(); i++) {
                    String candidate = altArray.optString(i, "");
                    if (!TextUtils.isEmpty(candidate)) alts.add(candidate.trim());
                }
                for (String altPkg : alts) {
                    if (altPkg.equals(selfPkg)) continue;
                    Intent altIntent = pm.getLaunchIntentForPackage(altPkg);
                    if (altIntent != null) {
                        launchIntent = altIntent;
                        launchedPkg = altPkg;
                        method = "alternate-package";
                        break;
                    }
                }
            }

            // 3. Standard Android system action/category intent (Camera, Clock, Calculator, Gallery, Dialer, Settings, etc.)
            if (launchIntent == null) {
                Intent sysIntent = resolveSystemAppIntent(!TextUtils.isEmpty(appId) ? appId : label, pm);
                if (sysIntent == null && !TextUtils.isEmpty(query)) {
                    sysIntent = resolveSystemAppIntent(query, pm);
                }
                if (sysIntent != null) {
                    ComponentName resolvedComp = sysIntent.resolveActivity(pm);
                    if (resolvedComp != null) {
                        launchedPkg = resolvedComp.getPackageName();
                    }
                    launchIntent = sysIntent;
                    method = "system-intent";
                }
            }

            // 4. Scored launcher-activity search across visible installed apps
            if (launchIntent == null) {
                String searchTarget = !TextUtils.isEmpty(query) ? query : label;
                if (!TextUtils.isEmpty(searchTarget)) {
                    String needle = searchTarget.toLowerCase(Locale.ROOT).trim();
                    Intent mainIntent = new Intent(Intent.ACTION_MAIN, null);
                    mainIntent.addCategory(Intent.CATEGORY_LAUNCHER);
                    List<ResolveInfo> resolved = pm.queryIntentActivities(mainIntent, 0);

                    ResolveInfo bestInfo = null;
                    int bestScore = 0;
                    String bestLabel = label;

                    for (ResolveInfo ri : resolved) {
                        if (ri == null || ri.activityInfo == null) continue;
                        String rPkgRaw = ri.activityInfo.packageName;
                        if (TextUtils.isEmpty(rPkgRaw) || rPkgRaw.equals(selfPkg)) continue;

                        CharSequence l = ri.loadLabel(pm);
                        String rawName = l != null ? l.toString().trim() : rPkgRaw;
                        String appName = rawName.toLowerCase(Locale.ROOT);
                        String rPkg = rPkgRaw.toLowerCase(Locale.ROOT);

                        int score = 0;
                        if (appName.equals(needle)) score = 100;
                        else if (rPkg.equals(needle)) score = 95;
                        else if (appName.startsWith(needle)) score = 80;
                        else if (appName.contains(" " + needle) || appName.contains(needle + " ")) score = 70;
                        else if (appName.contains(needle)) score = 50;
                        else if (needle.length() >= 3 && rPkg.contains(needle)) score = 30;

                        if (score > bestScore) {
                            bestScore = score;
                            bestInfo = ri;
                            bestLabel = rawName;
                        }
                    }

                    if (bestInfo != null && bestInfo.activityInfo != null) {
                        String foundPkg = bestInfo.activityInfo.packageName;
                        Intent foundIntent = pm.getLaunchIntentForPackage(foundPkg);
                        if (foundIntent == null) {
                            foundIntent = new Intent(Intent.ACTION_MAIN);
                            foundIntent.addCategory(Intent.CATEGORY_LAUNCHER);
                            foundIntent.setComponent(new ComponentName(foundPkg, bestInfo.activityInfo.name));
                        }
                        launchIntent = foundIntent;
                        launchedPkg = foundPkg;
                        label = bestLabel;
                        method = "label-match";
                    }
                }
            }

            if (launchIntent == null) {
                JSObject ret = new JSObject();
                ret.put("launched", false);
                ret.put("errorCode", "NOT_INSTALLED");
                ret.put("detail", label + " is device par install ya available nahi mila.");
                call.resolve(ret);
                return;
            }

            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launchIntent);

            JSObject ret = new JSObject();
            ret.put("launched", true);
            ret.put("appLabel", label);
            if (launchedPkg != null) ret.put("packageName", launchedPkg);
            if (method != null) ret.put("method", method);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("errorCode", "LAUNCH_FAILED");
            ret.put("detail", label + " launch nahi ho saka: " + e.getMessage());
            call.resolve(ret);
        }
    }

    private String findFlashlightCameraId(CameraManager cm) throws Exception {
        for (String id : cm.getCameraIdList()) {
            CameraCharacteristics chars = cm.getCameraCharacteristics(id);
            Boolean hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
            Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
            if (Boolean.TRUE.equals(hasFlash) && (facing == null || facing == CameraCharacteristics.LENS_FACING_BACK)) {
                return id;
            }
        }
        for (String id : cm.getCameraIdList()) {
            CameraCharacteristics chars = cm.getCameraCharacteristics(id);
            Boolean hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
            if (Boolean.TRUE.equals(hasFlash)) {
                return id;
            }
        }
        return null;
    }

    private synchronized void ensureTorchCallback(CameraManager cm, String camId) {
        if (torchCallbackRegistered || cm == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }
        trackedTorchCameraId = camId;
        try {
            cm.registerTorchCallback(new CameraManager.TorchCallback() {
                @Override
                public void onTorchModeChanged(String cameraId, boolean enabled) {
                    if (trackedTorchCameraId == null || trackedTorchCameraId.equals(cameraId)) {
                        torchEnabled = enabled;
                    }
                }

                @Override
                public void onTorchModeUnavailable(String cameraId) {
                    if (trackedTorchCameraId == null || trackedTorchCameraId.equals(cameraId)) {
                        torchEnabled = false;
                    }
                }
            }, new android.os.Handler(android.os.Looper.getMainLooper()));
            torchCallbackRegistered = true;
        } catch (Exception ignored) {}
    }

    @PluginMethod
    public void getFlashlightStatus(PluginCall call) {
        try {
            CameraManager cm = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            if (cm == null) {
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("enabled", false);
                ret.put("detail", "Camera service unavailable.");
                call.resolve(ret);
                return;
            }
            String camId = findFlashlightCameraId(cm);
            if (camId != null) {
                ensureTorchCallback(cm, camId);
            }
            JSObject ret = new JSObject();
            ret.put("supported", camId != null);
            ret.put("enabled", camId != null && torchEnabled);
            if (camId == null) {
                ret.put("detail", "Is device par flashlight hardware detect nahi hui.");
            }
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("enabled", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void setFlashlight(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        try {
            CameraManager cm = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            if (cm == null) {
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("enabled", false);
                ret.put("detail", "CameraManager unavailable.");
                call.resolve(ret);
                return;
            }
            String camId = findFlashlightCameraId(cm);
            if (camId == null) {
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("enabled", false);
                ret.put("detail", "Is device par flashlight support mojood nahi hai.");
                call.resolve(ret);
                return;
            }
            ensureTorchCallback(cm, camId);
            cm.setTorchMode(camId, enabled);
            torchEnabled = enabled;
            JSObject ret = new JSObject();
            ret.put("supported", true);
            ret.put("enabled", enabled);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("enabled", false);
            ret.put("detail", e.getMessage() != null ? e.getMessage() : "Flashlight toggle fail ho gaya.");
            call.resolve(ret);
        }
    }

    private int mapVolumeStream(String stream) {
        if ("ring".equals(stream)) return AudioManager.STREAM_RING;
        if ("alarm".equals(stream)) return AudioManager.STREAM_ALARM;
        if ("call".equals(stream)) return AudioManager.STREAM_VOICE_CALL;
        return AudioManager.STREAM_MUSIC;
    }

    @PluginMethod
    public void getVolumeStatus(PluginCall call) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) {
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("detail", "AudioManager unavailable.");
                call.resolve(ret);
                return;
            }
            String streamKey = call.getString("stream", "media");
            int streamType = mapVolumeStream(streamKey);
            int cur = am.getStreamVolume(streamType);
            int max = Math.max(1, am.getStreamMaxVolume(streamType));
            int pct = Math.round((cur * 100f) / max);

            JSObject ret = new JSObject();
            ret.put("supported", true);
            ret.put("stream", streamKey);
            ret.put("percent", pct);
            ret.put("current", cur);
            ret.put("max", max);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void setDeviceVolume(PluginCall call) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) {
                JSObject ret = new JSObject();
                ret.put("ok", false);
                ret.put("detail", "AudioManager unavailable.");
                call.resolve(ret);
                return;
            }
            String streamKey = call.getString("stream", "media");
            int streamType = mapVolumeStream(streamKey);
            int max = Math.max(1, am.getStreamMaxVolume(streamType));
            Integer levelPct = call.getInt("levelPercent");
            String direction = call.getString("direction", "");

            if (levelPct != null) {
                int clampedPct = Math.max(0, Math.min(100, levelPct));
                int targetVol = Math.round((clampedPct / 100f) * max);
                am.setStreamVolume(streamType, targetVol, AudioManager.FLAG_SHOW_UI);
            } else if ("up".equals(direction)) {
                am.adjustStreamVolume(streamType, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI);
            } else if ("down".equals(direction)) {
                am.adjustStreamVolume(streamType, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
            } else if ("mute".equals(direction)) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.adjustStreamVolume(streamType, AudioManager.ADJUST_MUTE, AudioManager.FLAG_SHOW_UI);
                } else {
                    am.setStreamVolume(streamType, 0, AudioManager.FLAG_SHOW_UI);
                }
            }

            int updated = am.getStreamVolume(streamType);
            int updatedPct = Math.round((updated * 100f) / max);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("percent", updatedPct);
            ret.put("current", updated);
            ret.put("max", max);
            call.resolve(ret);
        } catch (SecurityException se) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("detail", "Android Do Not Disturb policy ki wajah se system ringer/volume mute nahi ho sakta. Sound settings open karein.");
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("ok", false);
            ret.put("detail", e.getMessage() != null ? e.getMessage() : "Volume change nahi ho saka.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void setNativeAlarm(PluginCall call) {
        Integer hour = call.getInt("hour");
        Integer minute = call.getInt("minute");
        String message = call.getString("label", "URFI Alarm");
        if (hour == null || minute == null) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", "Alarm time missing.");
            call.resolve(ret);
            return;
        }
        try {
            Intent intent = new Intent(AlarmClock.ACTION_SET_ALARM)
                .putExtra(AlarmClock.EXTRA_HOUR, Math.max(0, Math.min(23, hour)))
                .putExtra(AlarmClock.EXTRA_MINUTES, Math.max(0, Math.min(59, minute)))
                .putExtra(AlarmClock.EXTRA_MESSAGE, message)
                .putExtra(AlarmClock.EXTRA_SKIP_UI, false);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

            PackageManager pm = getContext().getPackageManager();
            if (intent.resolveActivity(pm) == null) {
                JSObject ret = new JSObject();
                ret.put("launched", false);
                ret.put("detail", "Is device par Android Clock app intent available nahi hai.");
                call.resolve(ret);
                return;
            }
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void openMapsNavigation(PluginCall call) {
        String destination = call.getString("destination", "");
        String mode = call.getString("mode", "search");
        try {
            Uri uri;
            if (!TextUtils.isEmpty(destination)) {
                String encoded = Uri.encode(destination.trim());
                if ("navigate".equals(mode)) {
                    uri = Uri.parse("google.navigation:q=" + encoded);
                } else {
                    uri = Uri.parse("geo:0,0?q=" + encoded);
                }
            } else {
                uri = Uri.parse("geo:0,0?q=");
            }

            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PackageManager pm = getContext().getPackageManager();
            if (isPackageInstalled(pm, "com.google.android.apps.maps")) {
                intent.setPackage("com.google.android.apps.maps");
            }
            if (intent.resolveActivity(pm) == null) {
                String fallbackUrl = !TextUtils.isEmpty(destination)
                    ? "https://www.google.com/maps/search/?api=1&query=" + Uri.encode(destination.trim())
                    : "https://maps.google.com";
                intent = new Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            }
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", e.getMessage() != null ? e.getMessage() : "Google Maps open nahi ho saka.");
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void openSystemSettings(PluginCall call) {
        String key = call.getString("settingKey", "general");
        if ("app_info".equals(key)) {
            try {
                Intent appIntent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                appIntent.setData(Uri.fromParts("package", getContext().getPackageName(), null));
                appIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(appIntent);
                JSObject ret = new JSObject();
                ret.put("launched", true);
                call.resolve(ret);
                return;
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("launched", false);
                ret.put("detail", e.getMessage());
                call.resolve(ret);
                return;
            }
        }

        String action = Settings.ACTION_SETTINGS;
        switch (key) {
            case "wifi":
                action = Settings.ACTION_WIFI_SETTINGS;
                break;
            case "bluetooth":
                action = Settings.ACTION_BLUETOOTH_SETTINGS;
                break;
            case "sound":
                action = Settings.ACTION_SOUND_SETTINGS;
                break;
            case "display":
                action = Settings.ACTION_DISPLAY_SETTINGS;
                break;
            case "battery":
                action = Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS;
                break;
            case "location":
                action = Settings.ACTION_LOCATION_SOURCE_SETTINGS;
                break;
            case "storage":
                action = Settings.ACTION_INTERNAL_STORAGE_SETTINGS;
                break;
            case "date_time":
                action = Settings.ACTION_DATE_SETTINGS;
                break;
            case "accessibility":
                action = Settings.ACTION_ACCESSIBILITY_SETTINGS;
                break;
            case "apps":
                action = Settings.ACTION_APPLICATION_SETTINGS;
                break;
            case "notification_access":
                action = Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS;
                break;
            default:
                action = Settings.ACTION_SETTINGS;
                break;
        }
        try {
            Intent intent = new Intent(action);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("launched", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void checkContactsPermission(PluginCall call) {
        PermissionState state = getPermissionState("contacts");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestContactsPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("state", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("contacts", call, "contactsPermsCallback");
    }

    @PermissionCallback
    private void contactsPermsCallback(PluginCall call) {
        if (call == null) return;
        PermissionState state = getPermissionState("contacts");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void pickContact(PluginCall call) {
        try {
            Intent pickIntent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
            pickIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(call, pickIntent, "pickContactResult");
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("error", e.getMessage() != null ? e.getMessage() : "Android Contacts Picker open nahi ho saka.");
            call.resolve(ret);
        }
    }

    @ActivityCallback
    private void pickContactResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }

        Uri contactUri = result.getData().getData();
        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(
                contactUri,
                new String[]{
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                },
                null,
                null,
                null
            );
            if (cursor != null && cursor.moveToFirst()) {
                int nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                int numIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                String name = nameIdx >= 0 ? cursor.getString(nameIdx) : "";
                String phone = numIdx >= 0 ? cursor.getString(numIdx) : "";
                if (!TextUtils.isEmpty(phone)) {
                    JSObject ret = new JSObject();
                    ret.put("picked", true);
                    ret.put("name", !TextUtils.isEmpty(name) ? name.trim() : phone.trim());
                    ret.put("phone", phone.trim());
                    call.resolve(ret);
                    return;
                }
            }
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("error", "Selected contact mein phone number mojood nahi hai.");
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("picked", false);
            ret.put("error", e.getMessage() != null ? e.getMessage() : "Selected contact read nahi ho saka.");
            call.resolve(ret);
        } finally {
            if (cursor != null) cursor.close();
        }
    }

    @PluginMethod
    public void searchContacts(PluginCall call) {
        Context ctx = getContext();
        int perm = ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_CONTACTS);
        if (perm != PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("permissionGranted", false);
            ret.put("contacts", new JSArray());
            call.resolve(ret);
            return;
        }

        String rawQuery = call.getString("query", "");
        String query = rawQuery != null ? rawQuery.toLowerCase(Locale.ROOT).trim().replaceAll("\\s+", " ") : "";
        String queryDigits = query.replaceAll("[^0-9]", "");
        String[] queryTokens = query.isEmpty() ? new String[0] : query.split(" ");

        java.util.List<JSObject> exactList = new java.util.ArrayList<>();
        java.util.List<JSObject> prefixList = new java.util.ArrayList<>();
        java.util.List<JSObject> containsList = new java.util.ArrayList<>();
        Set<String> seenPhones = new HashSet<>();
        Cursor cursor = null;
        try {
            cursor = ctx.getContentResolver().query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                },
                null,
                null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
            );
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    String name = cursor.getString(0);
                    String phone = cursor.getString(1);
                    if (name == null || phone == null) continue;

                    String trimmedName = name.trim();
                    String trimmedPhone = phone.trim();
                    String phoneDigits = trimmedPhone.replaceAll("[^0-9]", "");
                    if (TextUtils.isEmpty(phoneDigits)) continue;

                    // Canonicalize local/international duplicates (e.g. 0300... vs 92300...)
                    String dedupKey = phoneDigits.length() >= 10
                        ? phoneDigits.substring(phoneDigits.length() - 10)
                        : phoneDigits;
                    if (seenPhones.contains(dedupKey)) continue;

                    String lowerName = trimmedName.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
                    int tier = 0; // 0 = no match, 1 = contains, 2 = prefix, 3 = exact
                    if (query.isEmpty()) {
                        tier = 2;
                    } else if (lowerName.equals(query) || (!queryDigits.isEmpty() && phoneDigits.equals(queryDigits))) {
                        tier = 3;
                    } else if (lowerName.startsWith(query)) {
                        tier = 2;
                    } else if (lowerName.contains(query) || query.contains(lowerName) || trimmedPhone.contains(query) || (!queryDigits.isEmpty() && phoneDigits.contains(queryDigits))) {
                        tier = 1;
                    } else if (queryTokens.length > 1) {
                        boolean allTokensMatch = true;
                        for (String tok : queryTokens) {
                            if (!tok.isEmpty() && !lowerName.contains(tok)) {
                                allTokensMatch = false;
                                break;
                            }
                        }
                        if (allTokensMatch) tier = 1;
                    }

                    if (tier > 0) {
                        seenPhones.add(dedupKey);
                        JSObject item = new JSObject();
                        item.put("name", trimmedName);
                        item.put("phone", trimmedPhone);
                        if (tier == 3) exactList.add(item);
                        else if (tier == 2) prefixList.add(item);
                        else containsList.add(item);
                    }
                }
            }
        } finally {
            if (cursor != null) cursor.close();
        }

        JSArray results = new JSArray();
        int added = 0;
        for (JSObject item : exactList) {
            if (added >= 50) break;
            results.put(item);
            added++;
        }
        for (JSObject item : prefixList) {
            if (added >= 50) break;
            results.put(item);
            added++;
        }
        for (JSObject item : containsList) {
            if (added >= 50) break;
            results.put(item);
            added++;
        }

        JSObject ret = new JSObject();
        ret.put("permissionGranted", true);
        ret.put("contacts", results);
        call.resolve(ret);
    }

    @PluginMethod
    public void getNotificationAccessStatus(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("enabled", isNotificationListenerEnabled());
        call.resolve(ret);
    }

    @PluginMethod
    public void getActiveNotifications(PluginCall call) {
        boolean enabled = isNotificationListenerEnabled();
        JSObject ret = new JSObject();
        ret.put("enabled", enabled);
        JSArray arr = new JSArray();
        if (enabled) {
            List<UrfiNotificationListenerService.NotifSummary> list =
                UrfiNotificationListenerService.getRecentNotifications();
            for (UrfiNotificationListenerService.NotifSummary n : list) {
                JSObject obj = new JSObject();
                obj.put("packageName", n.packageName);
                obj.put("appName", n.appName);
                obj.put("title", n.title);
                obj.put("text", n.text);
                obj.put("timestamp", n.timestamp);
                arr.put(obj);
            }
        }
        ret.put("notifications", arr);
        call.resolve(ret);
    }

    private boolean isNotificationListenerEnabled() {
        Context ctx = getContext();
        String flat = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
        if (TextUtils.isEmpty(flat)) return false;
        ComponentName cn = new ComponentName(ctx, UrfiNotificationListenerService.class);
        return flat.contains(cn.flattenToString()) || flat.contains(ctx.getPackageName());
    }

    @PluginMethod
    public void checkMicrophonePermission(PluginCall call) {
        PermissionState state = getPermissionState("microphone");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestMicrophonePermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("state", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "microphonePermsCallback");
    }

    @PermissionCallback
    private void microphonePermsCallback(PluginCall call) {
        if (call == null) return;
        PermissionState state = getPermissionState("microphone");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void checkCameraPermission(PluginCall call) {
        PermissionState state = getPermissionState("camera");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestCameraPermission(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("state", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("camera", call, "cameraPermsCallback");
    }

    @PermissionCallback
    private void cameraPermsCallback(PluginCall call) {
        if (call == null) return;
        PermissionState state = getPermissionState("camera");
        boolean granted = state == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        ret.put("state", granted ? "granted" : state.toString());
        call.resolve(ret);
    }

    private String detectAudioOutputRoute(AudioManager am) {
        if (am == null) return "speaker";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            AudioDeviceInfo[] outputs = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            boolean hasBluetooth = false;
            boolean hasWired = false;
            for (AudioDeviceInfo dev : outputs) {
                int type = dev.getType();
                if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                    type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
                    type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                    type == AudioDeviceInfo.TYPE_BLE_SPEAKER ||
                    type == AudioDeviceInfo.TYPE_HEARING_AID) {
                    hasBluetooth = true;
                } else if (type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                    type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                    type == AudioDeviceInfo.TYPE_USB_HEADSET) {
                    hasWired = true;
                }
            }
            if (hasBluetooth) return "bluetooth";
            if (hasWired) return "wired";
        } else {
            if (am.isBluetoothA2dpOn() || am.isBluetoothScoOn()) return "bluetooth";
            if (am.isWiredHeadsetOn()) return "wired";
        }
        return "speaker";
    }

    @PluginMethod
    public void getAudioRouteStatus(PluginCall call) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) {
                JSObject ret = new JSObject();
                ret.put("supported", false);
                ret.put("route", "speaker");
                ret.put("mediaVolumePercent", 100);
                ret.put("isMuted", false);
                call.resolve(ret);
                return;
            }
            int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            int max = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
            int pct = Math.round((cur * 100f) / max);
            String route = detectAudioOutputRoute(am);
            boolean muted = cur == 0 || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && am.isStreamMute(AudioManager.STREAM_MUSIC));

            JSObject ret = new JSObject();
            ret.put("supported", true);
            ret.put("route", route);
            ret.put("mediaVolumePercent", pct);
            ret.put("isMuted", muted);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("supported", false);
            ret.put("route", "speaker");
            ret.put("mediaVolumePercent", 100);
            ret.put("isMuted", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void prepareVoiceAudioSession(PluginCall call) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am == null) {
                JSObject ret = new JSObject();
                ret.put("focusGranted", false);
                ret.put("route", "speaker");
                ret.put("mediaVolumePercent", 100);
                ret.put("isMuted", false);
                call.resolve(ret);
                return;
            }

            if (audioFocusListener == null) {
                audioFocusListener = focusChange -> {
                    // Keep AudioManager cleanly handled by OS callbacks
                };
            }

            int focusResult;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (activeAudioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    activeAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attrs)
                        .setOnAudioFocusChangeListener(audioFocusListener)
                        .build();
                }
                focusResult = am.requestAudioFocus(activeAudioFocusRequest);
            } else {
                focusResult = am.requestAudioFocus(
                    audioFocusListener,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                );
            }

            // Keep media routing rich and avoid earpiece/low-bandwidth voice-call trap after mic use
            try {
                am.setMode(AudioManager.MODE_NORMAL);
                if (am.isBluetoothScoOn()) {
                    am.stopBluetoothSco();
                    am.setBluetoothScoOn(false);
                }
            } catch (Exception ignored) {}

            String route = detectAudioOutputRoute(am);
            if ("speaker".equals(route)) {
                try {
                    am.setSpeakerphoneOn(true);
                } catch (Exception ignored) {}
            }

            int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            int max = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
            int pct = Math.round((cur * 100f) / max);
            boolean muted = cur == 0 || (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && am.isStreamMute(AudioManager.STREAM_MUSIC));

            JSObject ret = new JSObject();
            ret.put("focusGranted", focusResult == AudioManager.AUDIOFOCUS_REQUEST_GRANTED);
            ret.put("route", route);
            ret.put("mediaVolumePercent", pct);
            ret.put("isMuted", muted);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("focusGranted", false);
            ret.put("route", "speaker");
            ret.put("mediaVolumePercent", 100);
            ret.put("isMuted", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void releaseVoiceAudioSession(PluginCall call) {
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && activeAudioFocusRequest != null) {
                    am.abandonAudioFocusRequest(activeAudioFocusRequest);
                } else if (audioFocusListener != null) {
                    am.abandonAudioFocus(audioFocusListener);
                }
                try {
                    am.setMode(AudioManager.MODE_NORMAL);
                } catch (Exception ignored) {}
            }
            JSObject ret = new JSObject();
            ret.put("released", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("released", false);
            ret.put("detail", e.getMessage());
            call.resolve(ret);
        }
    }

    private boolean isPackageInstalled(PackageManager pm, String pkg) {
        try {
            pm.getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }
}
