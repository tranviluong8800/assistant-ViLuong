package com.troly.liquid3d;

import android.app.KeyguardManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;

import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ViLuongBridgePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            @SuppressWarnings("deprecation")
            int flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
            getWindow().addFlags(flags);
        }

        try {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
            getWindow().setStatusBarColor(Color.parseColor("#082f49"));
            getWindow().setNavigationBarColor(Color.parseColor("#082f49"));
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(false);
                controller.setAppearanceLightNavigationBars(false);
            }
            View rootView = findViewById(android.R.id.content);
            if (rootView != null) {
                rootView.setBackgroundColor(Color.parseColor("#082f49"));
                ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
                    Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                    int bottomPad = Math.max(bars.bottom, ime.bottom);
                    v.setPadding(bars.left, bars.top, bars.right, bottomPad);
                    return windowInsets;
                });
                ViewCompat.requestApplyInsets(rootView);
            }
        } catch (Exception ignored) {
        }

        ensureNotificationChannels();
        dispatchLaunchIntent(getIntent());
    }

    @Override
    public void onResume() {
        super.onResume();
        try {
            SharedPreferences prefs = getSharedPreferences(AssistantQuickSettingsTileService.PREFS_NAME, Context.MODE_PRIVATE);
            boolean hotwordEnabled = AssistantForegroundService.Companion.isHotwordEnabledPref(this);
            boolean tileEnabled = prefs.getBoolean(AssistantQuickSettingsTileService.KEY_ASSISTANT_TILE_ENABLED, false);
            if (hotwordEnabled != tileEnabled) {
                AssistantQuickSettingsTileService.Companion.setAssistantEnabled(this, hotwordEnabled);
            }
            boolean tileAdded = prefs.getBoolean(AssistantQuickSettingsTileService.KEY_QS_TILE_ADDED, false);
            Map<String, Object> payload = new HashMap<>();
            payload.put("enabled", hotwordEnabled);
            payload.put("hotwordEnabled", hotwordEnabled);
            payload.put("added", tileAdded);
            ViLuongBridgePlugin.dispatchIntentEvent("qs_tile_sync", payload);
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        dispatchLaunchIntent(intent);
    }

    private void dispatchLaunchIntent(Intent intent) {
        if (intent == null) return;
        boolean isFromQsLongPress = "android.service.quicksettings.action.QS_TILE_PREFERENCES".equals(intent.getAction());
        int openTab = intent.getIntExtra("open_tab", isFromQsLongPress ? 3 : -1);
        boolean hotword = intent.getBooleanExtra("hotword_triggered", false);
        boolean startListening = intent.getBooleanExtra("start_listening", false);
        if (hotword && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                if (km != null && km.isKeyguardLocked()) {
                    km.requestDismissKeyguard(this, null);
                }
            } catch (Exception ignored) {
            }
        }
        if (openTab >= 0 || hotword || startListening || isFromQsLongPress) {
            Map<String, Object> payload = new HashMap<>();
            payload.put("tab", openTab > 0 ? openTab : 3);
            payload.put("hotword", hotword);
            payload.put("hotword_triggered", hotword);
            payload.put("startListening", startListening);
            ViLuongBridgePlugin.dispatchIntentEvent("open_tab", payload);
        }
    }

    private void ensureNotificationChannels() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return;
                NotificationChannel bgChannel = new NotificationChannel(
                    AssistantForegroundService.CHANNEL_ID,
                    "Trợ Lý Liquid 3D (24/7)",
                    NotificationManager.IMPORTANCE_LOW
                );
                bgChannel.setDescription("Trợ lý đang nghe OK trợ lý và đọc thông báo nền 24/24");
                bgChannel.setShowBadge(false);

                NotificationChannel alertChannel = new NotificationChannel(
                    "troly_alerts_channel",
                    "Thông báo Trợ Lý Liquid 3D",
                    NotificationManager.IMPORTANCE_HIGH
                );
                alertChannel.setDescription("Hiển thị trạng thái trả lời và cảnh báo từ Trợ Lý Liquid 3D");

                nm.createNotificationChannel(bgChannel);
                nm.createNotificationChannel(alertChannel);
            }
        } catch (Exception ignored) {
        }
    }
}
