package com.magnetar.ludo.audio

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Offline procedural PCM sound synthesizer for Magnetar Ludo.
 * Zero network or external asset dependencies.
 */
class SoundEffectsManager {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    @Volatile
    var enabled: Boolean = true

    private val sampleRate = 22050

    fun playDiceRoll() {
        if (!enabled) return
        scope.launch {
            val pitches = listOf(680.0, 820.0, 740.0, 910.0, 620.0)
            pitches.forEachIndexed { idx, freq ->
                playToneSync(freq, durationMs = 40, amplitude = 0.22 - idx * 0.025, decay = 18.0)
                delay(55)
            }
        }
    }

    fun playStep(stepIndex: Int, totalSteps: Int) {
        if (!enabled) return
        scope.launch {
            val ratio = if (totalSteps > 1) stepIndex.toDouble() / (totalSteps - 1) else 0.0
            val freq = 420.0 + ratio * 190.0
            playToneSync(freq, durationMs = 70, amplitude = 0.24, decay = 14.0)
        }
    }

    fun playRelease() {
        if (!enabled) return
        scope.launch {
            playToneSync(392.0, 85, 0.22, 10.0)
            delay(65)
            playToneSync(523.25, 110, 0.24, 9.0)
            delay(70)
            playToneSync(659.25, 150, 0.22, 8.0)
        }
    }

    fun playPairFormed() {
        if (!enabled) return
        scope.launch {
            playToneSync(196.0, 110, 0.28, 10.0)
            playToneSync(392.0, 130, 0.22, 8.0)
            delay(60)
            playToneSync(587.33, 170, 0.22, 7.0)
        }
    }

    fun playCapture(isPair: Boolean) {
        if (!enabled) return
        scope.launch {
            val amp = if (isPair) 0.36 else 0.28
            playToneSync(160.0, 180, amp, 7.0)
            delay(50)
            playToneSync(110.0, 220, amp, 6.0)
        }
    }

    fun playThreeSixesPenalty() {
        if (!enabled) return
        scope.launch {
            playToneSync(360.0, 120, 0.24, 9.0)
            delay(100)
            playToneSync(240.0, 180, 0.26, 7.0)
        }
    }

    fun playHomeFinish() {
        if (!enabled) return
        scope.launch {
            listOf(523.25, 659.25, 783.99, 1046.5).forEach { freq ->
                playToneSync(freq, 130, 0.22, 8.0)
                delay(65)
            }
        }
    }

    fun playVictory() {
        if (!enabled) return
        scope.launch {
            listOf(523.25, 659.25, 783.99, 1046.5, 1318.5).forEach { freq ->
                playToneSync(freq, 220, 0.28, 5.5)
                delay(100)
            }
        }
    }

    private fun playToneSync(freq: Double, durationMs: Int, amplitude: Double, decay: Double) {
        val count = (sampleRate * (durationMs / 1000.0)).toInt().coerceAtLeast(1)
        val pcm = ShortArray(count)
        for (i in 0 until count) {
            val t = i.toDouble() / sampleRate
            val env = exp(-decay * t)
            val sample = sin(2.0 * PI * freq * t) * amplitude * env
            pcm[i] = (sample * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }

        val track = AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_GAME)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(pcm.size * 2)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()

        track.write(pcm, 0, pcm.size)
        track.play()
        Thread.sleep(durationMs.toLong() + 15L)
        track.release()
    }
}
