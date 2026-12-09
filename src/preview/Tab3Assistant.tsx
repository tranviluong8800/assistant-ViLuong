import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Keyboard,
  Loader2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  SearchCheck,
  Send,
  Settings,
  SkipForward,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { GlassTheme } from './types';
import { GlassCard, Icon3D, Toggle3D } from './LiquidBubble3D';
import { VoiceListenState } from './voiceWakeManager';
import { replayBlockedSpeech, ttsBus, TtsSnapshot } from './speechNormalizer';
import { formatMmSs, MusicPlaybackTelemetry } from './Tab4Web';
import { MicPermissionState } from './nativeBridge';

export interface ChatBubble {
  id: string;
  isUser: boolean;
  text: string;
  source: string;
}

export type SelfTestStepStatus = 'idle' | 'running' | 'pass' | 'fail';

export interface SelfTestState {
  visible: boolean;
  isRunning: boolean;
  promptHint: string;
  canSkipStep: boolean;
  step1: { status: SelfTestStepStatus; text: string };
  step2: { status: SelfTestStepStatus; text: string };
  step3: { status: SelfTestStepStatus; text: string };
  step4: { status: SelfTestStepStatus; text: string };
}

export function Tab3Assistant({
  theme,
  voiceState,
  alwaysListenEnabled,
  onToggleAlwaysListen,
  micPermissionState,
  micLevel,
  isAiThinking,
  apiKeyError,
  onOpenApiKeySettings,
  onOpenAppSettings,
  ttsMuted,
  onToggleTtsMuted,
  ordersCount,
  onOpenOrdersHistory,
  hotword,
  interimTranscript,
  lastCommittedSpeech,
  micStatus,
  onOrbTap,
  isOnline,
  onToggleOnline,
  messages,
  onSendCommand,
  musicTelemetry,
  hasActiveMedia,
  musicDuckStatus,
  onToggleMusicPlayPause,
  selfTest,
  onStartSelfTest,
  onSkipSelfTestStep,
}: {
  theme: GlassTheme;
  voiceState: VoiceListenState;
  alwaysListenEnabled: boolean;
  onToggleAlwaysListen: (enabled: boolean) => void;
  micPermissionState: MicPermissionState;
  micLevel: number;
  isAiThinking: boolean;
  apiKeyError: string;
  onOpenApiKeySettings: () => void;
  onOpenAppSettings: () => void;
  ttsMuted: boolean;
  onToggleTtsMuted: (muted: boolean) => void;
  ordersCount: number;
  onOpenOrdersHistory: () => void;
  hotword: string;
  interimTranscript: string;
  lastCommittedSpeech: string;
  micStatus: string;
  onOrbTap: () => void;
  isOnline: boolean;
  onToggleOnline: () => void;
  messages: ChatBubble[];
  onSendCommand: (cmd: string) => void;
  musicTelemetry: MusicPlaybackTelemetry;
  hasActiveMedia: boolean;
  musicDuckStatus: string;
  onToggleMusicPlayPause: () => void;
  selfTest: SelfTestState;
  onStartSelfTest: () => void;
  onSkipSelfTestStep: () => void;
}) {
  const [input, setInput] = useState('');
  const [isInputExpanded, setIsInputExpanded] = useState(false);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsSnapshot>(() => ttsBus.getSnapshot());
  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputBoxRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    return ttsBus.subscribe(setTtsSnapshot);
  }, []);

  useEffect(() => {
    if (!isInputExpanded) return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const handleOutside = (ev: MouseEvent | TouchEvent) => {
      const target = ev.target as Node | null;
      if (inputBoxRef.current && target && !inputBoxRef.current.contains(target)) {
        setIsInputExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isInputExpanded]);

  const quickCommands = [
    'OK trợ lý',
    'Tạo đơn cho anh Sơn, máy chặt, giá 5 triệu, cọc 1 triệu',
    'Mở bài hát Anh Nhớ Em',
    'Dừng nhạc',
    'Phát tiếp',
    'Mở Google Maps gần đây',
    'Hôm nay thời tiết thế nào',
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendCommand(input.trim());
    setInput('');
    setIsInputExpanded(false);
  };

  const micGranted = micPermissionState === 'granted';
  const effectiveSwitchOn = micGranted && alwaysListenEnabled && voiceState !== 'permission_denied';
  const isActivelyCapturing =
    micGranted && (voiceState === 'awake_command' || voiceState === 'waiting_wake');
  const isSpeaking = !ttsMuted && (ttsSnapshot.state === 'speaking' || voiceState === 'paused_tts');

  const switchRowText = !micGranted || voiceState === 'permission_denied'
    ? 'Chưa có quyền Mic - Bấm để cấp quyền'
    : !effectiveSwitchOn
      ? `Micro đang tắt (${hotword})`
      : voiceState === 'awake_command'
        ? 'Đang nghe lệnh... (ngừng 2.5s để chốt)'
        : `Đang lắng nghe "${hotword}"...`;

  const honestStatusBadge = isAiThinking
    ? 'Đang nghĩ...'
    : isSpeaking
      ? 'Đang nói...'
      : !micGranted || voiceState === 'permission_denied'
        ? 'Chưa có quyền Mic - Bấm để cấp quyền'
        : voiceState === 'awake_command'
          ? 'Đang nghe lệnh...'
          : voiceState === 'waiting_wake'
            ? `Đang lắng nghe "${hotword}"...`
            : !isOnline
              ? 'Offline'
              : 'Micro đang tắt — Bấm mic hoặc công tắc để nghe';

  const waveBars = [0.42, 0.72, 0.96, 0.65, 1.0, 0.76, 0.48];

  const renderStepBadge = (st: SelfTestStepStatus) => {
    if (st === 'running') return <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />;
    if (st === 'pass') return <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />;
    if (st === 'fail') return <XCircle className="w-4 h-4 text-rose-300 shrink-0" />;
    return <span className="w-3.5 h-3.5 rounded-full border border-white/40 inline-block shrink-0" />;
  };

  return (
    <div className="space-y-2 pb-40">
      {/* Top Self-Test Button */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onStartSelfTest}
          disabled={selfTest.isRunning}
          className="lg-btn-3d w-full rounded-2xl px-4 py-2.5 text-xs font-extrabold text-white bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
        >
          <SearchCheck className="w-4 h-4" />
          {selfTest.isRunning ? 'Đang tự kiểm tra trợ lý (4 bước)...' : '🔍 Tự kiểm tra trợ lý'}
        </button>
      </div>

      {/* 4-Step Real Self-Test Results Card */}
      {selfTest.visible && (
        <GlassCard theme={theme} className="p-3 space-y-2 border-sky-300/60">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold">Kết quả tự kiểm tra 4 bước</h3>
            {selfTest.isRunning && selfTest.canSkipStep && (
              <button
                type="button"
                onClick={onSkipSelfTestStep}
                className="rounded-lg px-2 py-1 text-[10px] font-bold bg-white/20 hover:bg-white/30 inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3 h-3" />
                Chuyển bước tiếp
              </button>
            )}
          </div>

          {selfTest.promptHint && (
            <div className="rounded-xl px-2.5 py-1.5 text-[11px] font-bold bg-amber-500/25 border border-amber-300/40 text-amber-100">
              {selfTest.promptHint}
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-black/25">
              {renderStepBadge(selfTest.step1.status)}
              <span className="font-semibold">{selfTest.step1.text}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-black/25">
              {renderStepBadge(selfTest.step2.status)}
              <span className="font-semibold">{selfTest.step2.text}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-black/25">
              {renderStepBadge(selfTest.step3.status)}
              <span className="font-semibold">{selfTest.step3.text}</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 bg-black/25">
              {renderStepBadge(selfTest.step4.status)}
              <span className="font-semibold">{selfTest.step4.text}</span>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Dual-Stream Now Playing Bar */}
      {hasActiveMedia && (
        <GlassCard theme={theme} className="p-2.5 flex items-center justify-between gap-2 border-emerald-300/50">
          <div className="flex items-center gap-2 min-w-0">
            <Icon3D size={30} gradient="linear-gradient(135deg, #10b981, #059669)">
              <Music className="w-3.5 h-3.5" />
            </Icon3D>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-emerald-200 truncate">
                {musicTelemetry.isPlaying && !musicTelemetry.userPaused
                  ? `Đang phát: ${musicTelemetry.title}`
                  : `⏸ Đã dừng nhạc: ${musicTelemetry.title} - ở ${formatMmSs(musicTelemetry.currentTime)}`}
              </div>
              <div className="text-[10px] font-mono opacity-90">
                {formatMmSs(musicTelemetry.currentTime)} / {formatMmSs(musicTelemetry.duration)}
                {musicTelemetry.sourceType === 'audio_fallback' ? ' · Audio dự phòng' : ' · YouTube'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMusicPlayPause}
            className={`lg-btn-3d rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer shrink-0 ${
              musicTelemetry.isPlaying && !musicTelemetry.userPaused
                ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                : 'bg-gradient-to-br from-emerald-500 to-green-700'
            }`}
          >
            {musicTelemetry.isPlaying && !musicTelemetry.userPaused ? (
              <>
                <Pause className="w-3 h-3" />
                Dừng nhạc
              </>
            ) : (
              <>
                <Play className="w-3 h-3" />
                Phát tiếp
              </>
            )}
          </button>
        </GlassCard>
      )}

      {musicDuckStatus && (
        <div className="rounded-2xl px-3.5 py-2 text-xs font-bold text-center bg-sky-950/75 border border-sky-300/45 text-sky-100 shadow-lg">
          {musicDuckStatus}
        </div>
      )}

      {/* Always-Listening Voice Assistant Switch + Online/Offline Switch */}
      <GlassCard theme={theme} className="p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Icon3D
              size={34}
              gradient={
                isOnline
                  ? 'linear-gradient(135deg, #34d399, #059669)'
                  : 'linear-gradient(135deg, #fbbf24, #d97706)'
              }
            >
              {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            </Icon3D>
            <p className="text-xs font-semibold leading-snug">
              {isOnline
                ? 'Trực tuyến · Kết nối Gemini / AI thật & lưu đơn'
                : 'Offline — Vẫn nghe lệnh máy & tạo đơn Offline'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleOnline}
            className="lg-btn-3d rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white bg-gradient-to-br from-slate-600 to-slate-800 cursor-pointer shrink-0"
          >
            {isOnline ? 'Thử Offline' : 'Bật Mạng'}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
          <div className="flex items-center gap-2 min-w-0">
            {isActivelyCapturing ? (
              <span className="relative flex h-3 w-3 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-85" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
              </span>
            ) : micGranted ? (
              <Mic className="w-4 h-4 shrink-0 text-sky-300" />
            ) : (
              <MicOff className="w-4 h-4 shrink-0 text-rose-300" />
            )}
            <span
              className={`text-xs font-bold truncate ${
                !micGranted ? 'text-rose-200' : ''
              }`}
            >
              {switchRowText}
            </span>
          </div>
          <Toggle3D
            checked={effectiveSwitchOn}
            onChange={onToggleAlwaysListen}
            accentGradient={theme.accentGradient}
          />
        </div>

        {micPermissionState === 'permanently_denied' && (
          <div className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 bg-rose-950/75 border border-rose-400/50">
            <span className="text-[11px] font-bold text-rose-100">
              Quyền Mic bị từ chối vĩnh viễn. Hãy bật Micro trong Cài đặt ứng dụng.
            </span>
            <button
              type="button"
              onClick={onOpenAppSettings}
              className="lg-btn-3d rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white bg-rose-600 inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Mở Cài đặt
            </button>
          </div>
        )}
      </GlassCard>

      {/* API Key Invalid Alert Banner (only shown when 401/403 occurs) */}
      {apiKeyError && (
        <button
          type="button"
          onClick={onOpenApiKeySettings}
          className="w-full rounded-2xl px-3.5 py-2.5 text-xs font-bold text-left bg-rose-950/85 border border-rose-400/60 text-rose-100 flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{apiKeyError}</span>
          </span>
          <span className="underline text-[11px] shrink-0">Đổi Key</span>
        </button>
      )}

      {/* Honest Voice + Live Waveform + TTS Mute Strip */}
      <div className="flex flex-col items-center justify-center gap-1.5 py-0.5">
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <span
            className={`text-[11px] font-bold text-center px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${
              !micGranted || voiceState === 'permission_denied'
                ? 'bg-rose-950/65 border-rose-400/50 text-rose-100'
                : voiceState === 'awake_command'
                  ? 'bg-rose-600/35 border-rose-300/60 text-white'
                  : 'bg-black/25 border-white/15'
            }`}
            style={{ color: micGranted ? theme.textSecondary : undefined }}
          >
            {voiceState === 'awake_command' && (
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping shrink-0" />
            )}
            {isAiThinking && <Loader2 className="w-3 h-3 animate-spin text-sky-300 shrink-0" />}
            <span>{honestStatusBadge}</span>
          </span>

          {/* Interactive TTS Mute / Unmute Button */}
          <button
            type="button"
            onClick={() => onToggleTtsMuted(!ttsMuted)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
              ttsMuted
                ? 'bg-slate-800/80 border-slate-400/40 text-slate-300'
                : 'bg-black/25 border-white/20 text-sky-200 hover:bg-white/15'
            }`}
            title={ttsMuted ? 'Bấm để bật loa đọc TTS' : 'Bấm để tắt tiếng đọc TTS'}
          >
            {ttsMuted ? <VolumeX className="w-3 h-3 text-rose-300" /> : <Volume2 className="w-3 h-3" />}
            <span>{ttsMuted ? 'TTS: Đã tắt tiếng' : ttsSnapshot.statusLabel}</span>
          </button>

          {ordersCount > 0 && (
            <button
              type="button"
              onClick={onOpenOrdersHistory}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 cursor-pointer"
            >
              <ClipboardList className="w-3 h-3" />
              <span>{ordersCount} đơn đã lưu</span>
            </button>
          )}
        </div>

        {/* Live Soundwave Meter (animated ONLY when actively capturing mic, static gray otherwise) */}
        {isActivelyCapturing && (
          <div className="flex items-center justify-center gap-1 h-6 px-3 py-1 rounded-full bg-black/30 border border-rose-400/40">
            {waveBars.map((scale, idx) => {
              const dynamic =
                voiceState === 'awake_command'
                  ? Math.max(22, Math.min(100, Math.round((0.18 + micLevel * scale) * 100)))
                  : Math.max(18, Math.min(60, Math.round((0.12 + micLevel * scale * 0.5) * 100)));
              return (
                <span
                  key={idx}
                  style={{ height: `${dynamic}%` }}
                  className={`w-1 rounded-full transition-all duration-100 ${
                    voiceState === 'awake_command' ? 'bg-rose-400' : 'bg-sky-300/80'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Layer 3 Interactive Fallback Button if Autoplay/SpeechSynthesis Blocked */}
        {!ttsMuted && ttsSnapshot.state === 'blocked' && ttsSnapshot.pendingSpeech && (
          <button
            type="button"
            onClick={() => replayBlockedSpeech()}
            className="lg-btn-3d rounded-2xl px-4 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-rose-600 inline-flex items-center gap-2 cursor-pointer animate-pulse"
          >
            <Volume2 className="w-4 h-4" />
            Bấm để nghe trả lời
          </button>
        )}

        {/* Active clean non-repeating preview */}
        {interimTranscript && (
          <div className="rounded-2xl px-3 py-1 text-xs font-semibold bg-white/20 border border-white/40 max-w-[94%] text-center">
            Đang nghe: “{interimTranscript}”
          </div>
        )}

        {/* Committed sentence confirmation */}
        {!interimTranscript && lastCommittedSpeech && (
          <div className="rounded-2xl px-3 py-1 text-xs font-bold bg-emerald-500/25 border border-emerald-300/45 text-emerald-100 max-w-[94%] text-center">
            Anh vừa nói: “{lastCommittedSpeech}”
          </div>
        )}

        {micStatus && (
          <div
            className={`rounded-xl px-3 py-1 text-[11px] max-w-[95%] text-center ${
              voiceState === 'permission_denied' || !micGranted
                ? 'bg-rose-950/70 text-rose-200 border border-rose-400/40'
                : 'bg-black/30 text-amber-200'
            }`}
          >
            {micStatus}
          </div>
        )}
      </div>

      {/* Quick Command Chips */}
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {quickCommands.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => onSendCommand(cmd)}
            style={{ background: theme.accentGradient }}
            className="lg-btn-3d rounded-2xl px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Conversation Feed */}
      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.isUser ? 'justify-end' : 'justify-start'}`}>
            <GlassCard
              theme={theme}
              className={`max-w-[88%] p-2.5 rounded-2xl ${m.isUser ? 'border-sky-300/60' : ''}`}
            >
              <p className="text-xs leading-relaxed whitespace-pre-line">{m.text}</p>
              <div className="text-[10px] mt-1 font-semibold opacity-75">{m.source}</div>
            </GlassCard>
          </div>
        ))}
      </div>

      {/* Auto-Collapsing Input Pill above bottom center orb */}
      <div className="absolute bottom-[106px] left-3 right-3 z-30 flex justify-center pointer-events-none">
        {!isInputExpanded ? (
          <div
            style={{ background: theme.cardBg, color: theme.textPrimary }}
            className={`${theme.isLight ? 'lg-glass-light' : 'lg-glass'} pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 shadow-xl border border-white/55`}
          >
            <button
              type="button"
              onClick={onOrbTap}
              style={{
                background: voiceState === 'awake_command'
                  ? 'linear-gradient(135deg, #f43f5e, #e11d48)'
                  : theme.accentGradient,
              }}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-white shadow cursor-pointer active:scale-95 transition-transform ${
                voiceState === 'awake_command' ? 'animate-pulse ring-2 ring-rose-300' : ''
              }`}
              aria-label="Nghe OK trợ lý"
              title="Bấm để xin quyền Mic & nghe lệnh"
            >
              <Mic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsInputExpanded(true)}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-white/15 text-xs font-semibold cursor-pointer"
              aria-label="Mở bàn phím hỏi trợ lý"
            >
              <Keyboard className="w-3.5 h-3.5 opacity-90" />
              <span>Hỏi trợ lý...</span>
            </button>
          </div>
        ) : (
          <form ref={inputBoxRef} onSubmit={handleSubmit} className="pointer-events-auto w-full">
            <GlassCard theme={theme} className="p-2 flex items-center gap-2 rounded-2xl shadow-2xl border border-white/60">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nói hoặc gõ: Tạo đơn cho anh Sơn, máy chặt, giá 5 triệu..."
                className="flex-1 bg-transparent px-2 py-1.5 text-xs focus:outline-none"
              />
              <button
                type="submit"
                style={{ background: theme.accentGradient }}
                className="lg-btn-3d rounded-xl px-3.5 py-2 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Gửi
              </button>
            </GlassCard>
          </form>
        )}
      </div>
    </div>
  );
}
