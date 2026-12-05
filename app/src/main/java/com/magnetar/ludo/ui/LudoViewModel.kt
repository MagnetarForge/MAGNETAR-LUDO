package com.magnetar.ludo.ui

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.magnetar.ludo.audio.SoundEffectsManager
import com.magnetar.ludo.engine.LudoEngine
import com.magnetar.ludo.engine.MovementTiming
import com.magnetar.ludo.model.*
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class LudoViewModel(application: Application) : AndroidViewModel(application) {
    private val prefs = application.getSharedPreferences("magnetar_ludo_prefs", Context.MODE_PRIVATE)
    private val soundManager = SoundEffectsManager()
    private var rollJob: Job? = null
    private var resultPulseJob: Job? = null
    private var moveJob: Job? = null

    private val _screen = MutableStateFlow(ScreenId.SPLASH)
    val screen: StateFlow<ScreenId> = _screen.asStateFlow()

    private val _returnScreen = MutableStateFlow(ScreenId.MENU)
    private val _isPaused = MutableStateFlow(false)
    val isPaused: StateFlow<Boolean> = _isPaused.asStateFlow()

    private val _settings = MutableStateFlow(loadSettings())
    val settings: StateFlow<GameSettings> = _settings.asStateFlow()

    private val _playerConfigs = MutableStateFlow(
        listOf(
            PlayerConfig(PlayerColor.RED, "Player 1", active = true),
            PlayerConfig(PlayerColor.GREEN, "Player 2", active = true),
            PlayerConfig(PlayerColor.YELLOW, "Player 3", active = true),
            PlayerConfig(PlayerColor.BLUE, "Player 4", active = true)
        )
    )
    val playerConfigs: StateFlow<List<PlayerConfig>> = _playerConfigs.asStateFlow()

    private val _gameState = MutableStateFlow<GameState?>(null)
    val gameState: StateFlow<GameState?> = _gameState.asStateFlow()

    private val _rollingColor = MutableStateFlow<PlayerColor?>(null)
    val rollingColor: StateFlow<PlayerColor?> = _rollingColor.asStateFlow()

    private val _resultPulseColor = MutableStateFlow<PlayerColor?>(null)
    val resultPulseColor: StateFlow<PlayerColor?> = _resultPulseColor.asStateFlow()

    private val _activeAnimation = MutableStateFlow<ActiveMoveAnimation?>(null)
    val activeAnimation: StateFlow<ActiveMoveAnimation?> = _activeAnimation.asStateFlow()

    init {
        soundManager.enabled = _settings.value.soundEnabled
    }

    private fun loadSettings(): GameSettings {
        return GameSettings(
            soundEnabled = prefs.getBoolean("sound", true),
            hapticsEnabled = prefs.getBoolean("haptics", true),
            fastAnimations = prefs.getBoolean("fast_anim", false),
            autoMoveSingle = prefs.getBoolean("auto_move", false),
            showMoveHints = prefs.getBoolean("move_hints", true)
        )
    }

    fun updateSettings(next: GameSettings) {
        _settings.value = next
        soundManager.enabled = next.soundEnabled
        prefs.edit()
            .putBoolean("sound", next.soundEnabled)
            .putBoolean("haptics", next.hapticsEnabled)
            .putBoolean("fast_anim", next.fastAnimations)
            .putBoolean("auto_move", next.autoMoveSingle)
            .putBoolean("move_hints", next.showMoveHints)
            .apply()
    }

    fun navigate(target: ScreenId) {
        _screen.value = target
    }

    fun openRules(from: ScreenId) {
        _returnScreen.value = from
        _screen.value = ScreenId.RULES
    }

    fun openSettings(from: ScreenId) {
        _returnScreen.value = from
        _screen.value = ScreenId.SETTINGS
    }

    fun navigateBackFromSubscreen() {
        _screen.value = _returnScreen.value
    }

    fun startMatch(players: List<PlayerConfig>) {
        rollJob?.cancel()
        resultPulseJob?.cancel()
        moveJob?.cancel()
        _rollingColor.value = null
        _resultPulseColor.value = null
        _activeAnimation.value = null
        _playerConfigs.value = players
        _gameState.value = LudoEngine.createInitialState(players)
        _isPaused.value = false
        _screen.value = ScreenId.GAMEPLAY
    }

    fun rollDice(color: PlayerColor) {
        val current = _gameState.value ?: return
        if (_isPaused.value || _rollingColor.value != null || _activeAnimation.value != null) return
        if (current.phase != TurnPhase.AWAITING_ROLL) return
        if (LudoEngine.getActivePlayer(current).color != color) return

        resultPulseJob?.cancel()
        _resultPulseColor.value = null
        _rollingColor.value = color
        soundManager.playDiceRoll()

        val rollDurationMs = if (_settings.value.fastAnimations) 240L else 420L
        rollJob?.cancel()
        rollJob = viewModelScope.launch {
            delay(rollDurationMs)
            while (_isPaused.value) delay(50L)
            val next = LudoEngine.applyDiceRoll(current)
            _rollingColor.value = null
            if (next.statusMessage.contains("THREE CONSECUTIVE SIXES", ignoreCase = true)) {
                soundManager.playThreeSixesPenalty()
            } else if (next.phase == TurnPhase.AWAITING_MOVE || next.consecutiveSixes > 0) {
                _resultPulseColor.value = color
                resultPulseJob = viewModelScope.launch {
                    delay(480L)
                    _resultPulseColor.value = null
                }
            }
            _gameState.value = next
        }
    }

    fun selectPendingRoll(rollId: String) {
        val current = _gameState.value ?: return
        if (_isPaused.value || _rollingColor.value != null || _activeAnimation.value != null) return
        if (current.phase != TurnPhase.AWAITING_MOVE) return
        val next = LudoEngine.selectPendingRoll(current, rollId)
        if (next != current) {
            _gameState.value = next
        }
    }

    fun selectMove(moveId: String) {
        val current = _gameState.value ?: return
        if (_isPaused.value || _rollingColor.value != null || _activeAnimation.value != null) return
        if (current.phase != TurnPhase.AWAITING_MOVE) return
        val chosen = current.legalMoves.find { it.id == moveId } ?: return

        resultPulseJob?.cancel()
        _resultPulseColor.value = null

        val stepPath = LudoEngine.computeMoveStepPath(chosen)
        val stepMs = when {
            chosen.kind == MoveKind.RELEASE -> MovementTiming.RELEASE_DURATION_MS
            _settings.value.fastAnimations -> MovementTiming.FAST_STEP_DURATION_MS
            else -> MovementTiming.STEP_DURATION_MS
        }

        _gameState.value = current.copy(phase = TurnPhase.ANIMATING)
        _activeAnimation.value = ActiveMoveAnimation(
            move = chosen,
            stepPath = stepPath,
            stepIndex = 0,
            stage = AnimationStage.STEPPING
        )

        moveJob?.cancel()
        moveJob = viewModelScope.launch {
            delay(24L)
            for (idx in 1..stepPath.size) {
                while (_isPaused.value) delay(50L)
                _activeAnimation.value = ActiveMoveAnimation(
                    move = chosen,
                    stepPath = stepPath,
                    stepIndex = idx,
                    stage = AnimationStage.STEPPING
                )
                if (chosen.kind == MoveKind.RELEASE) {
                    soundManager.playRelease()
                } else {
                    soundManager.playStep(idx - 1, stepPath.size)
                }
                delay(stepMs)
            }

            delay(MovementTiming.POST_MOVE_SETTLE_MS)

            if (chosen.willCaptureIds.isNotEmpty()) {
                soundManager.playCapture(chosen.willCapturePair)
                _activeAnimation.value = ActiveMoveAnimation(
                    move = chosen,
                    stepPath = stepPath,
                    stepIndex = stepPath.size,
                    stage = AnimationStage.CAPTURING
                )
                delay(MovementTiming.CAPTURE_RETURN_DURATION_MS)
            }

            val committed = LudoEngine.applyMove(current.copy(phase = TurnPhase.ANIMATING), chosen.id)
            if (committed.phase == TurnPhase.GAME_OVER) {
                soundManager.playVictory()
                _screen.value = ScreenId.WINNER
            } else if (chosen.willFinish) {
                soundManager.playHomeFinish()
            } else if (chosen.willFormPair) {
                soundManager.playPairFormed()
            }
            _activeAnimation.value = null
            _gameState.value = committed
        }
    }

    fun setPaused(paused: Boolean) {
        _isPaused.value = paused
    }

    fun restartMatch() {
        rollJob?.cancel()
        resultPulseJob?.cancel()
        moveJob?.cancel()
        _rollingColor.value = null
        _resultPulseColor.value = null
        _activeAnimation.value = null
        val currentPlayers = _gameState.value?.players ?: _playerConfigs.value
        _gameState.value = LudoEngine.createInitialState(currentPlayers)
        _isPaused.value = false
        _screen.value = ScreenId.GAMEPLAY
    }
}
