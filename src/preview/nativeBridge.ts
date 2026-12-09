import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

export type MicPermissionState = 'unknown' | 'granted' | 'denied' | 'permanently_denied';

export interface MicPermissionResult {
  status: MicPermissionState;
  granted: boolean;
  shouldShowRationale: boolean;
}

export interface ViLuongBridgePluginInterface {
  checkMicPermission(): Promise<{ status?: string; granted?: boolean; shouldShowRationale?: boolean }>;
  requestMicPermission(): Promise<{ status?: string; granted?: boolean; shouldShowRationale?: boolean }>;
  openAppSettings(): Promise<{ ok?: boolean }>;
  openAppDetailsSettings(): Promise<{ ok?: boolean }>;
  getNetworkStatus(): Promise<{ online?: boolean }>;
  vibrate(options?: { durationMs?: number }): Promise<{ ok?: boolean }>;
  startHotwordService(): Promise<{ ok?: boolean; reason?: string }>;
  stopHotwordService(): Promise<{ ok?: boolean }>;
  pauseHotwordForSpeech(): Promise<{ ok?: boolean }>;
  resumeHotwordAfterSpeech(): Promise<{ ok?: boolean }>;
  setHotword(options: { hotword: string }): Promise<{ ok?: boolean }>;
  setLockscreenEnabled(options: { enabled: boolean }): Promise<{ ok?: boolean }>;
  speakNative(options: { text: string; normalize?: boolean; interrupt?: boolean }): Promise<{ ok?: boolean }>;
  stopSpeaking(): Promise<{ ok?: boolean }>;
  setTtsMuted(options: { muted: boolean }): Promise<{ ok?: boolean; muted?: boolean }>;
  updateTtsSettings(options: { volume?: number; rate?: number; pitch?: number }): Promise<{ ok?: boolean }>;
  startBackgroundService(): Promise<{ ok?: boolean }>;
  stopBackgroundService(): Promise<{ ok?: boolean }>;
  showFloatingBubble(options: { listening: boolean }): Promise<{ ok?: boolean }>;
  hideFloatingBubble(): Promise<{ ok?: boolean }>;
  setBubbleListening(options: { listening: boolean }): Promise<{ ok?: boolean }>;
  showMusicIsland(options: { title: string; playing: boolean }): Promise<{ ok?: boolean }>;
  hideMusicIsland(): Promise<{ ok?: boolean }>;
  checkNativePermissions(): Promise<Record<string, unknown>>;
  openOverlaySettings(): Promise<{ ok?: boolean }>;
  openNotificationListenerSettings(): Promise<{ ok?: boolean }>;
  openBatteryWhitelist(): Promise<{ ok?: boolean; oem?: string }>;
  requestIgnoreBattery(): Promise<{ ok?: boolean }>;
  openAccessibilitySettings(): Promise<{ ok?: boolean }>;
  openSystemSetting(options: { target: string }): Promise<{ ok?: boolean }>;
  openExternalUrl(options: { url: string }): Promise<{ ok?: boolean }>;
  setSystemVolume(options: { percent: number }): Promise<{ ok?: boolean }>;
  controlWifi(options: { enable: boolean }): Promise<{ result?: string }>;
  controlBluetooth(options: { enable: boolean }): Promise<{ result?: string }>;
  launchAppByName(options: { name: string }): Promise<{ ok?: boolean }>;
  getInstalledApps(): Promise<{ apps?: { packageName: string; appName: string; iconBase64?: string }[] }>;
  makePhoneCall(options: { phone: string }): Promise<{ ok?: boolean }>;
  composeSms(options: { phone: string; body: string }): Promise<{ ok?: boolean }>;
  syncAssistantTile(options: { enabled: boolean }): Promise<{ ok?: boolean }>;
  setQuickSettingsTileVisible(options: { visible: boolean }): Promise<{ ok?: boolean }>;
  requestAddQuickSettingsTile(): Promise<{ status?: string }>;
  getQuickSettingsTileStatus(): Promise<{ visible?: boolean; added?: boolean; enabled?: boolean }>;
  saveApiKeysConfig(options: { routingMode: string; slots: unknown[] }): Promise<{ ok?: boolean }>;
  resetApiKeyStatuses(): Promise<{ slots?: unknown[] }>;
  checkApiKeyStatus(options: { slot: unknown }): Promise<{ ok?: boolean; status?: string; message?: string }>;
  callAiWithFailover(options: {
    prompt: string;
    routingMode?: string;
    slots?: unknown[];
  }): Promise<{
    ok?: boolean;
    reply?: string;
    usedSlotNumber?: number;
    usedProviderName?: string;
    failoverLog?: string;
    allExhausted?: boolean;
    lastHttpCode?: number;
    isAuthError?: boolean;
    isNetworkError?: boolean;
    slots?: unknown[];
  }>;
  addListener(
    eventName: 'nativeEvent',
    listenerFunc: (event: { type?: string; payload?: Record<string, unknown> }) => void,
  ): Promise<PluginListenerHandle>;
}

let cachedBridge: ViLuongBridgePluginInterface | null = null;

export function isCapacitorNative(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return Capacitor.isNativePlatform() || Boolean(window.AndroidBridge);
  } catch {
    return typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  }
}

export function isRealCapacitorPluginAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getViLuongBridge(): ViLuongBridgePluginInterface | null {
  if (!isRealCapacitorPluginAvailable()) return null;
  if (!cachedBridge) {
    try {
      cachedBridge = registerPlugin<ViLuongBridgePluginInterface>('ViLuongBridge');
    } catch {
      cachedBridge = null;
    }
  }
  return cachedBridge;
}

export function getCapacitorSpeech() {
  return SpeechRecognition;
}

function normalizePermissionState(raw?: string, granted?: boolean): MicPermissionState {
  if (granted || raw === 'granted') return 'granted';
  if (raw === 'permanently_denied') return 'permanently_denied';
  if (raw === 'denied' || raw === 'prompt-with-rationale' || raw === 'prompt') return 'denied';
  return 'unknown';
}

export async function checkNativeMicPermission(): Promise<MicPermissionResult> {
  const bridge = getViLuongBridge();
  if (bridge) {
    try {
      const res = await bridge.checkMicPermission();
      const status = normalizePermissionState(res?.status, res?.granted);
      return {
        status,
        granted: status === 'granted',
        shouldShowRationale: Boolean(res?.shouldShowRationale),
      };
    } catch {
      // Fallback to Capacitor SpeechRecognition plugin permission check
    }
    try {
      const perm = await SpeechRecognition.checkPermissions();
      const state = perm?.speechRecognition;
      const granted = state === 'granted';
      return {
        status: granted ? 'granted' : state === 'denied' ? 'denied' : 'unknown',
        granted,
        shouldShowRationale: state === 'prompt-with-rationale',
      };
    } catch {
      return { status: 'unknown', granted: false, shouldShowRationale: false };
    }
  }

  // Browser check via Permissions API (passive, never shows popup unexpectedly)
  if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (status.state === 'granted') {
        return { status: 'granted', granted: true, shouldShowRationale: false };
      }
      if (status.state === 'denied') {
        return { status: 'permanently_denied', granted: false, shouldShowRationale: false };
      }
      return { status: 'denied', granted: false, shouldShowRationale: false };
    } catch {
      // Firefox / Safari may throw for 'microphone' query
    }
  }

  return { status: 'unknown', granted: false, shouldShowRationale: false };
}

export async function requestNativeMicPermission(): Promise<MicPermissionResult> {
  const bridge = getViLuongBridge();
  if (bridge) {
    try {
      const res = await bridge.requestMicPermission();
      const status = normalizePermissionState(res?.status, res?.granted);
      if (status === 'granted') {
        try {
          await SpeechRecognition.requestPermissions();
        } catch {
          // ignore if plugin shares same RECORD_AUDIO permission
        }
      }
      return {
        status,
        granted: status === 'granted',
        shouldShowRationale: Boolean(res?.shouldShowRationale),
      };
    } catch {
      try {
        const perm = await SpeechRecognition.requestPermissions();
        const granted = perm?.speechRecognition === 'granted';
        return {
          status: granted ? 'granted' : 'denied',
          granted,
          shouldShowRationale: perm?.speechRecognition === 'prompt-with-rationale',
        };
      } catch {
        return { status: 'denied', granted: false, shouldShowRationale: false };
      }
    }
  }

  // Browser interactive prompt via getUserMedia
  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      return { status: 'granted', granted: true, shouldShowRationale: false };
    } catch (err: any) {
      const name = String(err?.name || '');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return { status: 'permanently_denied', granted: false, shouldShowRationale: false };
      }
      return { status: 'denied', granted: false, shouldShowRationale: false };
    }
  }

  return { status: 'denied', granted: false, shouldShowRationale: false };
}

export async function openNativeAppSettings(): Promise<boolean> {
  const bridge = getViLuongBridge();
  if (bridge) {
    try {
      const res = await bridge.openAppSettings();
      return Boolean(res?.ok ?? true);
    } catch {
      return false;
    }
  }
  return false;
}

export async function checkNativeNetworkStatus(): Promise<boolean> {
  const bridge = getViLuongBridge();
  if (bridge) {
    try {
      const res = await bridge.getNetworkStatus();
      if (typeof res?.online === 'boolean') {
        return res.online;
      }
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export async function vibrateNative(durationMs = 70): Promise<void> {
  const bridge = getViLuongBridge();
  if (bridge) {
    try {
      await bridge.vibrate({ durationMs });
      return;
    } catch {
      // ignore
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // ignore
    }
  }
}

export function initNativeEventForwarder(): () => void {
  const bridge = getViLuongBridge();
  if (!bridge || typeof window === 'undefined') {
    return () => {};
  }

  let handle: PluginListenerHandle | null = null;
  let disposed = false;

  try {
    bridge
      .addListener('nativeEvent', (event) => {
        if (disposed || !event) return;
        window.dispatchEvent(
          new CustomEvent('nativeEvent', {
            detail: {
              type: event.type,
              payload: event.payload || {},
            },
          }),
        );
      })
      .then((h) => {
        if (disposed) {
          h.remove().catch(() => {});
        } else {
          handle = h;
        }
      })
      .catch(() => {});
  } catch {
    // ignore listener error
  }

  return () => {
    disposed = true;
    if (handle) {
      handle.remove().catch(() => {});
      handle = null;
    }
  };
}
