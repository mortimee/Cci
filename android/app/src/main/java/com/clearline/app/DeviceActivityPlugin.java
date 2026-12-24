package com.clearline.app;

import android.app.ActivityManager;
import android.app.AppOpsManager;
import android.app.usage.StorageStats;
import android.app.usage.StorageStatsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Environment;
import android.os.Process;
import android.os.StatFs;
import android.os.storage.StorageManager;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "DeviceActivity")
public class DeviceActivityPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    @PluginMethod
    public void hasUsagePermission(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", isUsageAccessGranted(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void openUsageAccessSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.setData(Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception firstError) {
            try {
                Intent fallback = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
            } catch (Exception secondError) {
                call.reject("Unable to open Usage Access settings.", secondError);
                return;
            }
        }
        JSObject result = new JSObject();
        result.put("opened", true);
        call.resolve(result);
    }

    @PluginMethod
    public void openAppInfo(PluginCall call) {
        String packageName = call.getString("packageName");
        if (packageName == null || packageName.trim().isEmpty()) {
            call.reject("Missing packageName");
            return;
        }
        Context context = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + packageName.trim()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject result = new JSObject();
            result.put("opened", true);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Unable to open App Info for " + packageName, ex);
        }
    }

    @PluginMethod
    public void killBackgroundApp(PluginCall call) {
        String packageName = call.getString("packageName");
        if (packageName == null || packageName.trim().isEmpty()) {
            call.reject("Missing packageName");
            return;
        }
        String pkg = packageName.trim();
        Context context = getContext();
        if (pkg.equals(context.getPackageName())) {
            call.reject("Cannot terminate Clearline itself.");
            return;
        }
        try {
            ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                am.killBackgroundProcesses(pkg);
            }
            JSObject result = new JSObject();
            result.put("success", true);
            result.put("packageName", pkg);
            call.resolve(result);
        } catch (Exception ex) {
            call.reject("Failed to stop background processes for " + pkg, ex);
        }
    }

    @PluginMethod
    public void killAllBackground(PluginCall call) {
        Context context = getContext();
        ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        String selfPkg = context.getPackageName();

        Set<String> excluded = new HashSet<>();
        excluded.add(selfPkg);
        JSArray excludeArr = call.getArray("excludePackages");
        if (excludeArr != null) {
            for (int i = 0; i < excludeArr.length(); i++) {
                try {
                    String item = excludeArr.getString(i);
                    if (item != null && !item.isEmpty()) {
                        excluded.add(item);
                    }
                } catch (Exception ignored) {
                }
            }
        }

        executor.execute(() -> {
            int attempted = 0;
            int skipped = 0;
            try {
                PackageManager pm = context.getPackageManager();
                List<ApplicationInfo> installed = pm.getInstalledApplications(0);
                for (ApplicationInfo info : installed) {
                    if (excluded.contains(info.packageName)) {
                        skipped++;
                        continue;
                    }
                    if (am != null) {
                        am.killBackgroundProcesses(info.packageName);
                        attempted++;
                    }
                }
                JSObject result = new JSObject();
                result.put("attempted", attempted);
                result.put("skipped", skipped);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("Failed to clear background processes", ex);
            }
        });
    }

    @PluginMethod
    public void getDeviceSnapshot(PluginCall call) {
        executor.execute(() -> {
            try {
                Context context = getContext();
                JSObject snapshot = buildSnapshot(context);
                call.resolve(snapshot);
            } catch (Exception ex) {
                call.reject("Failed to read device activity: " + ex.getMessage(), ex);
            }
        });
    }

    private JSObject buildSnapshot(Context context) {
        PackageManager pm = context.getPackageManager();
        ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        boolean usageGranted = isUsageAccessGranted(context);
        long now = System.currentTimeMillis();

        Calendar startCal = Calendar.getInstance();
        startCal.set(Calendar.HOUR_OF_DAY, 0);
        startCal.set(Calendar.MINUTE, 0);
        startCal.set(Calendar.SECOND, 0);
        startCal.set(Calendar.MILLISECOND, 0);
        long startOfDay = startCal.getTimeInMillis();
        long eventWindowStart = Math.max(startOfDay - (6L * 60L * 60L * 1000L), now - (24L * 60L * 60L * 1000L));

        // 1. Device metadata
        String deviceName = resolveDeviceName(context);
        String manufacturer = capitalize(Build.MANUFACTURER != null ? Build.MANUFACTURER : "Android");
        String osVersion = "Android " + Build.VERSION.RELEASE + " · API " + Build.VERSION.SDK_INT;

        int totalRamMb = 4096;
        int availRamMb = 1536;
        if (am != null) {
            ActivityManager.MemoryInfo memInfo = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(memInfo);
            totalRamMb = (int) Math.max(1024, memInfo.totalMem / (1024L * 1024L));
            availRamMb = (int) Math.max(0, memInfo.availMem / (1024L * 1024L));
        }
        int usedRamMb = Math.max(0, totalRamMb - availRamMb);

        int storageTotalGb = 128;
        try {
            StatFs statFs = new StatFs(Environment.getDataDirectory().getPath());
            long totalBytes = statFs.getTotalBytes();
            storageTotalGb = (int) Math.max(1, Math.round(totalBytes / (1024.0 * 1024.0 * 1024.0)));
        } catch (Exception ignored) {
        }

        int batteryLevel = readBatteryLevel(context);

        // 2. Gather running processes (limited to own + visible on Android 8+)
        Map<String, ActivityManager.RunningAppProcessInfo> runningProcessMap = new HashMap<>();
        if (am != null) {
            try {
                List<ActivityManager.RunningAppProcessInfo> procs = am.getRunningAppProcesses();
                if (procs != null) {
                    for (ActivityManager.RunningAppProcessInfo proc : procs) {
                        if (proc.pkgList != null) {
                            for (String pkg : proc.pkgList) {
                                runningProcessMap.put(pkg, proc);
                            }
                        }
                        if (proc.processName != null) {
                            runningProcessMap.put(proc.processName, proc);
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        // 3. Gather real usage stats & events if Usage Access is granted
        Map<String, Long> fgTimeMs = new HashMap<>();
        Map<String, Long> bgServiceTimeMs = new HashMap<>();
        Map<String, Long> lastUsedMs = new HashMap<>();
        Map<String, Boolean> activeNowMap = new HashMap<>();
        Map<String, Boolean> bgServiceActiveMap = new HashMap<>();
        Map<String, List<JSObject>> eventsByPkg = new HashMap<>();

        long[] hourlyFgMs = new long[24];
        long[] hourlyBgMs = new long[24];

        if (usageGranted) {
            UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
            if (usm != null) {
                try {
                    List<UsageStats> statsList = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, startOfDay, now);
                    if (statsList != null) {
                        for (UsageStats stat : statsList) {
                            String pkg = stat.getPackageName();
                            if (pkg == null) continue;
                            long fg = stat.getTotalTimeInForeground();
                            if (fg > 0) {
                                fgTimeMs.put(pkg, getLong(fgTimeMs, pkg) + fg);
                            }
                            long last = stat.getLastTimeUsed();
                            if (last > getLong(lastUsedMs, pkg)) {
                                lastUsedMs.put(pkg, last);
                            }
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                long fgs = stat.getTotalTimeForegroundServiceUsed();
                                if (fgs > 0) {
                                    bgServiceTimeMs.put(pkg, getLong(bgServiceTimeMs, pkg) + fgs);
                                }
                            }
                        }
                    }
                } catch (Exception ignored) {
                }

                try {
                    UsageEvents usageEvents = usm.queryEvents(eventWindowStart, now);
                    UsageEvents.Event event = new UsageEvents.Event();
                    Map<String, Long> activeStartByPkg = new HashMap<>();
                    Map<String, Long> fgsStartByPkg = new HashMap<>();
                    SimpleDateFormat timeFmt = new SimpleDateFormat("HH:mm:ss", Locale.getDefault());
                    Calendar evCal = Calendar.getInstance();

                    // Collect newest events per package
                    while (usageEvents != null && usageEvents.hasNextEvent()) {
                        usageEvents.getNextEvent(event);
                        String pkg = event.getPackageName();
                        if (pkg == null) continue;
                        long ts = event.getTimeStamp();
                        int type = event.getEventType();

                        if (ts > getLong(lastUsedMs, pkg)) {
                            lastUsedMs.put(pkg, ts);
                        }

                        // Track intervals for 24-hour chart (today only)
                        if (type == UsageEvents.Event.ACTIVITY_RESUMED) {
                            activeStartByPkg.put(pkg, ts);
                            activeNowMap.put(pkg, true);
                        } else if (type == UsageEvents.Event.ACTIVITY_PAUSED || type == UsageEvents.Event.ACTIVITY_STOPPED) {
                            activeNowMap.put(pkg, false);
                            Long started = activeStartByPkg.remove(pkg);
                            if (started != null && ts > started && ts >= startOfDay) {
                                long duration = Math.min(ts - started, 3L * 60L * 60L * 1000L);
                                evCal.setTimeInMillis(ts);
                                int hour = evCal.get(Calendar.HOUR_OF_DAY);
                                hourlyFgMs[hour] += duration;
                            }
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && type == UsageEvents.Event.FOREGROUND_SERVICE_START) {
                            fgsStartByPkg.put(pkg, ts);
                            bgServiceActiveMap.put(pkg, true);
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && type == UsageEvents.Event.FOREGROUND_SERVICE_STOP) {
                            bgServiceActiveMap.put(pkg, false);
                            Long started = fgsStartByPkg.remove(pkg);
                            if (started != null && ts > started && ts >= startOfDay) {
                                long duration = Math.min(ts - started, 3L * 60L * 60L * 1000L);
                                evCal.setTimeInMillis(ts);
                                int hour = evCal.get(Calendar.HOUR_OF_DAY);
                                hourlyBgMs[hour] += duration;
                            }
                        }

                        String eventLabel = describeEventType(type);
                        if (eventLabel != null) {
                            List<JSObject> list = eventsByPkg.get(pkg);
                            if (list == null) {
                                list = new ArrayList<>();
                                eventsByPkg.put(pkg, list);
                            }
                            JSObject evObj = new JSObject();
                            evObj.put("id", pkg + "-" + ts + "-" + type);
                            evObj.put("timestamp", timeFmt.format(new Date(ts)));
                            evObj.put("minutesAgo", Math.max(0, (int) ((now - ts) / 60000L)));
                            evObj.put("type", mapEventCategory(type));
                            evObj.put("title", eventLabel);
                            String cls = event.getClassName();
                            if (cls != null && !cls.isEmpty()) {
                                int lastDot = cls.lastIndexOf('.');
                                String shortCls = lastDot >= 0 ? cls.substring(lastDot + 1) : cls;
                                evObj.put("detail", shortCls + " · " + pkg);
                            } else {
                                evObj.put("detail", pkg);
                            }
                            evObj.put("durationSec", 0);
                            evObj.put("dataKb", 0);
                            list.add(evObj);
                            if (list.size() > 12) {
                                list.remove(0);
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        }

        // 4. Enumerate ALL installed + system apps
        StorageStatsManager ssm = null;
        if (usageGranted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ssm = (StorageStatsManager) context.getSystemService(Context.STORAGE_STATS_SERVICE);
        }

        List<ApplicationInfo> installed = pm.getInstalledApplications(PackageManager.GET_META_DATA);
        List<JSObject> appObjects = new ArrayList<>();
        String selfPkg = context.getPackageName();

        for (ApplicationInfo info : installed) {
            String pkg = info.packageName;
            if (pkg == null) continue;

            CharSequence rawLabel = pm.getApplicationLabel(info);
            String label = rawLabel != null ? rawLabel.toString().trim() : "";
            if (label.isEmpty()) {
                label = pkg;
            }

            boolean isSystem = (info.flags & ApplicationInfo.FLAG_SYSTEM) != 0
                    || (info.flags & ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0;
            boolean isLaunchable = pm.getLaunchIntentForPackage(pkg) != null;

            String version = "1.0";
            try {
                PackageInfo pInfo = pm.getPackageInfo(pkg, 0);
                if (pInfo.versionName != null && !pInfo.versionName.isEmpty()) {
                    version = pInfo.versionName;
                }
            } catch (Exception ignored) {
            }

            long fgMs = getLong(fgTimeMs, pkg);
            long fgsMs = getLong(bgServiceTimeMs, pkg);
            int fgMin = (int) Math.round(fgMs / 60000.0);
            int bgMin = (int) Math.round(fgsMs / 60000.0);

            long lastMs = getLong(lastUsedMs, pkg);
            int lastOpenedMinAgo = lastMs > 0
                    ? Math.max(0, (int) ((now - lastMs) / 60000L))
                    : 1440;

            double cacheMb = 0;
            double dataMb = 0;
            if (ssm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                try {
                    StorageStats ss = ssm.queryStatsForPackage(
                            StorageManager.UUID_DEFAULT,
                            pkg,
                            Process.myUserHandle()
                    );
                    cacheMb = Math.round((ss.getCacheBytes() / (1024.0 * 1024.0)) * 10.0) / 10.0;
                    dataMb = Math.round(((ss.getDataBytes() + ss.getAppBytes()) / (1024.0 * 1024.0)) * 10.0) / 10.0;
                } catch (Exception ignored) {
                }
            }

            ActivityManager.RunningAppProcessInfo procInfo = runningProcessMap.get(pkg);
            boolean isFgNow = Boolean.TRUE.equals(activeNowMap.get(pkg));
            boolean isBgSvcNow = Boolean.TRUE.equals(bgServiceActiveMap.get(pkg));
            boolean recentlyUsed = usageGranted && lastMs > 0 && (now - lastMs) < (25L * 60L * 1000L);
            boolean isSelf = pkg.equals(selfPkg);

            String procState = "stopped";
            int pid = 0;
            if (procInfo != null) {
                pid = procInfo.pid;
                if (procInfo.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND_SERVICE) {
                    procState = "running";
                } else if (procInfo.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_SERVICE) {
                    procState = "idle";
                } else {
                    procState = "cached";
                }
            } else if (isFgNow || isBgSvcNow) {
                procState = "running";
            } else if (recentlyUsed) {
                procState = "cached";
            }

            // Build process entries
            JSArray procArray = new JSArray();
            JSObject mainProc = new JSObject();
            mainProc.put("id", pkg + "-main");
            mainProc.put("pid", pid);
            mainProc.put("name", info.processName != null ? info.processName : pkg);
            mainProc.put("serviceType", isSystem ? "System Process" : (isBgSvcNow ? "Foreground Service" : "App Process"));
            mainProc.put("description", isSelf
                    ? "Current Clearline UI process."
                    : (isSystem
                    ? "Installed system package. Use App Info to inspect permissions or force stop."
                    : "Application process tracked via Android usage & process APIs."));
            mainProc.put("state", procState);
            mainProc.put("ramMb", 0);
            mainProc.put("cpuPercent", 0);
            mainProc.put("wakeLocks", isBgSvcNow ? 1 : 0);
            mainProc.put("runningMinutes", Math.max(fgMin, bgMin));
            mainProc.put("protected", isSelf);
            procArray.put(mainProc);

            // Reverse events so newest appear first
            JSArray evArray = new JSArray();
            List<JSObject> pkgEvents = eventsByPkg.get(pkg);
            if (pkgEvents != null) {
                for (int i = pkgEvents.size() - 1; i >= 0; i--) {
                    evArray.put(pkgEvents.get(i));
                }
            }

            String category = resolveCategory(info, pkg, isSystem);
            String accentTone = resolveTone(category);

            JSObject appObj = new JSObject();
            appObj.put("id", pkg);
            appObj.put("name", label);
            appObj.put("packageName", pkg);
            appObj.put("version", version);
            appObj.put("category", category);
            appObj.put("icon", resolveIconKey(category));
            appObj.put("accentTone", accentTone);
            appObj.put("foregroundMinutes", fgMin);
            appObj.put("backgroundMinutes", bgMin);
            appObj.put("screenOffMinutes", bgMin);
            JSArray weekly = new JSArray();
            for (int i = 0; i < 6; i++) weekly.put(0);
            weekly.put(fgMin);
            appObj.put("weeklyMinutes", weekly);
            appObj.put("batteryPercent", 0);
            appObj.put("cacheMb", cacheMb);
            appObj.put("dataMb", dataMb);
            appObj.put("lastOpenedMinutesAgo", lastOpenedMinAgo);
            appObj.put("backgroundRestricted", false);
            appObj.put("exemptFromClearAll", isSystem || isSelf);
            appObj.put("isSystem", isSystem);
            appObj.put("isLaunchable", isLaunchable);
            appObj.put("processes", procArray);
            appObj.put("events", evArray);

            appObjects.add(appObj);
        }

        // Sort: active / most used first, then user apps, then alphabetical
        Collections.sort(appObjects, new Comparator<JSObject>() {
            @Override
            public int compare(JSObject a, JSObject b) {
                int fgA = a.optInt("foregroundMinutes", 0) + a.optInt("backgroundMinutes", 0);
                int fgB = b.optInt("foregroundMinutes", 0) + b.optInt("backgroundMinutes", 0);
                if (fgA != fgB) return Integer.compare(fgB, fgA);

                int evA = 0;
                int evB = 0;
                try {
                    evA = a.getJSONArray("events").length();
                    evB = b.getJSONArray("events").length();
                } catch (Exception ignored) {
                }
                if (evA != evB) return Integer.compare(evB, evA);

                boolean sysA = a.optBoolean("isSystem", false);
                boolean sysB = b.optBoolean("isSystem", false);
                if (sysA != sysB) return sysA ? 1 : -1;

                return a.optString("name", "").compareToIgnoreCase(b.optString("name", ""));
            }
        });

        JSArray appsJson = new JSArray();
        for (JSObject obj : appObjects) {
            appsJson.put(obj);
        }

        // 5. Hourly series JSON
        JSArray hourlyJson = new JSArray();
        for (int h = 0; h < 24; h++) {
            String label = h == 0 ? "12a" : (h < 12 ? h + "a" : (h == 12 ? "12p" : (h - 12) + "p"));
            JSObject pt = new JSObject();
            pt.put("hour", h);
            pt.put("label", label);
            pt.put("foregroundMin", Math.min(60, Math.round(hourlyFgMs[h] / 60000.0)));
            pt.put("backgroundMin", Math.min(60, Math.round(hourlyBgMs[h] / 60000.0)));
            hourlyJson.put(pt);
        }

        JSObject snapshot = new JSObject();
        snapshot.put("id", "android-device");
        snapshot.put("name", deviceName);
        snapshot.put("manufacturer", manufacturer);
        snapshot.put("model", Build.MODEL != null ? Build.MODEL : "Android");
        snapshot.put("osVersion", osVersion);
        snapshot.put("totalRamMb", totalRamMb);
        snapshot.put("osReservedRamMb", usedRamMb);
        snapshot.put("availableRamMb", availRamMb);
        snapshot.put("storageTotalGb", storageTotalGb);
        snapshot.put("batteryLevel", batteryLevel);
        snapshot.put("usageAccessGranted", usageGranted);
        snapshot.put("isRealDevice", true);
        snapshot.put("lastSyncedLabel", "Scanned " + new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date(now)));
        snapshot.put("apps", appsJson);
        snapshot.put("hourlyUsage", hourlyJson);
        return snapshot;
    }

    private boolean isUsageAccessGranted(Context context) {
        try {
            AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
            if (appOps == null) return false;
            int mode;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                mode = appOps.unsafeCheckOpNoThrow(
                        AppOpsManager.OPSTR_GET_USAGE_STATS,
                        Process.myUid(),
                        context.getPackageName()
                );
            } else {
                mode = appOps.checkOpNoThrow(
                        AppOpsManager.OPSTR_GET_USAGE_STATS,
                        Process.myUid(),
                        context.getPackageName()
                );
            }
            return mode == AppOpsManager.MODE_ALLOWED;
        } catch (Exception ex) {
            return false;
        }
    }

    private String resolveDeviceName(Context context) {
        try {
            String globalName = Settings.Global.getString(context.getContentResolver(), "device_name");
            if (globalName != null && !globalName.trim().isEmpty()) {
                return globalName.trim();
            }
        } catch (Exception ignored) {
        }
        try {
            String secureName = Settings.Secure.getString(context.getContentResolver(), "bluetooth_name");
            if (secureName != null && !secureName.trim().isEmpty()) {
                return secureName.trim();
            }
        } catch (Exception ignored) {
        }
        String manufacturer = capitalize(Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
        String model = Build.MODEL != null ? Build.MODEL.trim() : "Android Device";
        if (model.toLowerCase(Locale.ROOT).startsWith(manufacturer.toLowerCase(Locale.ROOT))) {
            return model;
        }
        return (manufacturer + " " + model).trim();
    }

    private int readBatteryLevel(Context context) {
        try {
            BatteryManager bm = (BatteryManager) context.getSystemService(Context.BATTERY_SERVICE);
            if (bm != null) {
                int cap = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                if (cap >= 0 && cap <= 100) return cap;
            }
        } catch (Exception ignored) {
        }
        try {
            IntentFilter filter = new IntentFilter(Intent.ACTION_BATTERY_CHANGED);
            Intent status = context.registerReceiver(null, filter);
            if (status != null) {
                int level = status.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = status.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                if (level >= 0 && scale > 0) {
                    return Math.round((level * 100f) / scale);
                }
            }
        } catch (Exception ignored) {
        }
        return 100;
    }

    private String describeEventType(int type) {
        if (type == UsageEvents.Event.ACTIVITY_RESUMED) return "Activity opened";
        if (type == UsageEvents.Event.ACTIVITY_PAUSED) return "Activity paused";
        if (type == UsageEvents.Event.ACTIVITY_STOPPED) return "Activity stopped";
        if (type == UsageEvents.Event.USER_INTERACTION) return "User interaction";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            if (type == UsageEvents.Event.FOREGROUND_SERVICE_START) return "Background service started";
            if (type == UsageEvents.Event.FOREGROUND_SERVICE_STOP) return "Background service stopped";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            if (type == UsageEvents.Event.STANDBY_BUCKET_CHANGED) return "Battery bucket updated";
        }
        return null;
    }

    private String mapEventCategory(int type) {
        if (type == UsageEvents.Event.ACTIVITY_RESUMED || type == UsageEvents.Event.USER_INTERACTION) {
            return "launch";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                && (type == UsageEvents.Event.FOREGROUND_SERVICE_START
                || type == UsageEvents.Event.FOREGROUND_SERVICE_STOP)) {
            return "background_sync";
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                && type == UsageEvents.Event.STANDBY_BUCKET_CHANGED) {
            return "sensor";
        }
        return "network";
    }

    private String resolveCategory(ApplicationInfo info, String pkg, boolean isSystem) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            switch (info.category) {
                case ApplicationInfo.CATEGORY_GAME:
                    return "Gaming";
                case ApplicationInfo.CATEGORY_AUDIO:
                case ApplicationInfo.CATEGORY_VIDEO:
                case ApplicationInfo.CATEGORY_IMAGE:
                    return "Media";
                case ApplicationInfo.CATEGORY_SOCIAL:
                    return "Social";
                case ApplicationInfo.CATEGORY_MAPS:
                    return "Navigation";
                case ApplicationInfo.CATEGORY_PRODUCTIVITY:
                    return "Productivity";
                case ApplicationInfo.CATEGORY_NEWS:
                    return "Social";
                default:
                    break;
            }
        }
        String lower = pkg.toLowerCase(Locale.ROOT);
        if (lower.contains("whatsapp") || lower.contains("telegram") || lower.contains("messaging")
                || lower.contains("mms") || lower.contains("signal") || lower.contains("discord")) {
            return "Messaging";
        }
        if (lower.contains("youtube") || lower.contains("spotify") || lower.contains("netflix")
                || lower.contains("music") || lower.contains("gallery") || lower.contains("camera")
                || lower.contains("video")) {
            return "Media";
        }
        if (lower.contains("instagram") || lower.contains("tiktok") || lower.contains("facebook")
                || lower.contains("twitter") || lower.contains("reddit") || lower.contains("snap")) {
            return "Social";
        }
        if (lower.contains("maps") || lower.contains("uber") || lower.contains("waze")) {
            return "Navigation";
        }
        if (lower.contains("bank") || lower.contains("pay") || lower.contains("mpesa")
                || lower.contains("wallet") || lower.contains("finance")) {
            return "Finance";
        }
        if (lower.contains("amazon") || lower.contains("shop") || lower.contains("store")
                || lower.contains("market")) {
            return "Shopping";
        }
        if (lower.contains("health") || lower.contains("fitness") || lower.contains("shealth")) {
            return "Health";
        }
        if (lower.contains("gmail") || lower.contains("mail") || lower.contains("docs")
                || lower.contains("office") || lower.contains("notes") || lower.contains("chrome")
                || lower.contains("browser") || lower.contains("calendar")) {
            return "Productivity";
        }
        return isSystem ? "System" : "Productivity";
    }

    private String resolveIconKey(String category) {
        switch (category) {
            case "Social":
                return "camera";
            case "Media":
                return "video";
            case "Messaging":
                return "message";
            case "Navigation":
                return "map";
            case "Finance":
                return "wallet";
            case "Shopping":
                return "bag";
            case "Health":
                return "heart";
            case "Gaming":
                return "gamepad";
            case "System":
                return "shield";
            default:
                return "globe";
        }
    }

    private String resolveTone(String category) {
        switch (category) {
            case "Social":
                return "orange";
            case "Media":
                return "rose";
            case "Messaging":
                return "emerald";
            case "Navigation":
                return "blue";
            case "Finance":
                return "slate";
            case "Shopping":
                return "amber";
            case "Health":
                return "rose";
            case "Gaming":
                return "indigo";
            case "System":
                return "slate";
            default:
                return "cyan";
        }
    }

    private static long getLong(Map<String, Long> map, String key) {
        Long value = map.get(key);
        return value != null ? value : 0L;
    }

    private String capitalize(String s) {
        if (s == null || s.isEmpty()) return "";
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
