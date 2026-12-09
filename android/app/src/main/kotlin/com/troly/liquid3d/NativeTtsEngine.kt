package com.troly.liquid3d

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import java.util.UUID

object NativeTtsEngine {
    const val PREFS_NAME = "TroLyPrefs"
    const val KEY_VOLUME = "app_volume_float"
    const val KEY_RATE = "tts_rate_float"
    const val KEY_PITCH = "tts_pitch_float"
    const val KEY_MUTED = "tts_muted"

    private var tts: TextToSpeech? = null
    private var isReady = false
    private var appVolume: Float = 0.9f
    private var speechRate: Float = 1.0f
    private var pitch: Float = 1.0f
    private var isMuted: Boolean = false
    private val pendingTexts = mutableListOf<Pair<String, Boolean>>()
    var onSpeechStarted: (() -> Unit)? = null
    var onSpeechFinished: (() -> Unit)? = null

    fun init(context: Context) {
        val appCtx = context.applicationContext
        val prefs = appCtx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        appVolume = prefs.getFloat(KEY_VOLUME, 0.9f)
        speechRate = prefs.getFloat(KEY_RATE, 1.0f)
        pitch = prefs.getFloat(KEY_PITCH, 1.0f)
        isMuted = prefs.getBoolean(KEY_MUTED, false)

        if (tts != null) return

        tts = TextToSpeech(appCtx) { status ->
            if (status == TextToSpeech.SUCCESS) {
                isReady = true
                tts?.language = Locale("vi", "VN")
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
                tts?.setAudioAttributes(attrs)
                tts?.setSpeechRate(speechRate)
                tts?.setPitch(pitch)
                tts?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {
                        onSpeechStarted?.invoke()
                    }
                    override fun onDone(utteranceId: String?) {
                        onSpeechFinished?.invoke()
                    }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) {
                        onSpeechFinished?.invoke()
                    }
                    override fun onError(utteranceId: String?, errorCode: Int) {
                        onSpeechFinished?.invoke()
                    }
                })
                val queued = synchronized(pendingTexts) {
                    val copy = pendingTexts.toList()
                    pendingTexts.clear()
                    copy
                }
                for ((txt, intr) in queued) {
                    speak(appCtx, txt, normalize = false, interrupt = intr)
                }
            }
        }
    }

    fun setMuted(context: Context, muted: Boolean) {
        isMuted = muted
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(KEY_MUTED, muted).apply()
        if (muted) {
            stop()
        }
    }

    fun isMuted(context: Context): Boolean {
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        isMuted = prefs.getBoolean(KEY_MUTED, false)
        return isMuted
    }

    fun updateSettings(context: Context, volume: Float, rate: Float, voicePitch: Float) {
        appVolume = volume.coerceIn(0.05f, 1.0f)
        speechRate = rate.coerceIn(0.6f, 1.6f)
        pitch = voicePitch.coerceIn(0.6f, 1.6f)

        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putFloat(KEY_VOLUME, appVolume)
            .putFloat(KEY_RATE, speechRate)
            .putFloat(KEY_PITCH, pitch)
            .apply()

        tts?.setSpeechRate(speechRate)
        tts?.setPitch(pitch)
    }

    fun speak(context: Context, rawText: String, normalize: Boolean = true, interrupt: Boolean = false) {
        init(context)
        if (isMuted) {
            onSpeechFinished?.invoke()
            return
        }
        val finalText = if (normalize) VietnameseSpeechNormalizer.normalizeForSpeech(rawText) else rawText
        if (finalText.isBlank()) {
            onSpeechFinished?.invoke()
            return
        }

        try {
            val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val maxMusic = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
            val currentMusic = am.getStreamVolume(AudioManager.STREAM_MUSIC)
            if (currentMusic == 0 && maxMusic > 0) {
                am.setStreamVolume(AudioManager.STREAM_MUSIC, (maxMusic * appVolume).toInt().coerceAtLeast(1), 0)
            }
        } catch (_: Exception) {
        }

        if (!isReady) {
            synchronized(pendingTexts) {
                if (interrupt) pendingTexts.clear()
                pendingTexts.add(finalText to interrupt)
            }
            return
        }

        val params = Bundle().apply {
            putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC)
            putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, appVolume)
        }
        val queueMode = if (interrupt) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
        onSpeechStarted?.invoke()
        tts?.speak(finalText, queueMode, params, UUID.randomUUID().toString())
    }

    fun stop() {
        try {
            synchronized(pendingTexts) { pendingTexts.clear() }
            tts?.stop()
        } catch (_: Exception) {
        }
    }
}
