package com.urfi.assistant;

import android.app.Notification;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class UrfiNotificationListenerService extends NotificationListenerService {

    public static class NotifSummary {
        public final String packageName;
        public final String appName;
        public final String title;
        public final String text;
        public final long timestamp;

        public NotifSummary(String packageName, String appName, String title, String text, long timestamp) {
            this.packageName = packageName;
            this.appName = appName;
            this.title = title;
            this.text = text;
            this.timestamp = timestamp;
        }
    }

    private static final List<NotifSummary> RECENT =
        Collections.synchronizedList(new ArrayList<>());
    private static volatile UrfiNotificationListenerService activeInstance = null;

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        activeInstance = this;
    }

    @Override
    public void onListenerDisconnected() {
        activeInstance = null;
        super.onListenerDisconnected();
    }

    @Override
    public void onDestroy() {
        activeInstance = null;
        super.onDestroy();
    }

    public static List<NotifSummary> getRecentNotifications() {
        List<NotifSummary> merged = new ArrayList<>();
        java.util.Set<String> seen = new java.util.HashSet<>();

        UrfiNotificationListenerService inst = activeInstance;
        if (inst != null) {
            try {
                StatusBarNotification[] active = inst.getActiveNotifications();
                if (active != null) {
                    for (StatusBarNotification sbn : active) {
                        NotifSummary item = inst.extractSummary(sbn);
                        if (item == null) continue;
                        String sig = item.packageName + "|" + item.title + "|" + item.text;
                        if (seen.add(sig)) {
                            merged.add(item);
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        synchronized (RECENT) {
            for (NotifSummary item : RECENT) {
                String sig = item.packageName + "|" + item.title + "|" + item.text;
                if (seen.add(sig)) {
                    merged.add(item);
                }
            }
        }

        merged.sort((a, b) -> Long.compare(b.timestamp, a.timestamp));
        if (merged.size() > 30) {
            return new ArrayList<>(merged.subList(0, 30));
        }
        return merged;
    }

    private NotifSummary extractSummary(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null) return null;
        String pkg = sbn.getPackageName();
        if (getPackageName().equals(pkg)) return null;

        Bundle extras = sbn.getNotification().extras;
        if (extras == null) return null;

        CharSequence titleSeq = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textSeq = extras.getCharSequence(Notification.EXTRA_TEXT);
        String title = titleSeq != null ? titleSeq.toString().trim() : "";
        String text = textSeq != null ? textSeq.toString().trim() : "";
        if (title.isEmpty() && text.isEmpty()) return null;

        String appName = pkg;
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            CharSequence label = pm.getApplicationLabel(ai);
            if (label != null) appName = label.toString();
        } catch (Exception ignored) {}

        return new NotifSummary(pkg, appName, title, text, sbn.getPostTime());
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        NotifSummary item = extractSummary(sbn);
        if (item == null) return;

        synchronized (RECENT) {
            RECENT.add(0, item);
            while (RECENT.size() > 25) {
                RECENT.remove(RECENT.size() - 1);
            }
        }
    }
}
