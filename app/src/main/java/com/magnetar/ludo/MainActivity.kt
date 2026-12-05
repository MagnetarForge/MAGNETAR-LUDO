package com.magnetar.ludo

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.magnetar.ludo.engine.MovementTiming
import com.magnetar.ludo.model.MoveKind
import com.magnetar.ludo.model.ScreenId
import com.magnetar.ludo.ui.LudoViewModel
import com.magnetar.ludo.ui.screens.*
import com.magnetar.ludo.ui.theme.MagnetarLudoTheme

class MainActivity : ComponentActivity() {
    private val viewModel: LudoViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MagnetarLudoTheme {
                val screen by viewModel.screen.collectAsState()
                val isPaused by viewModel.isPaused.collectAsState()
                val settings by viewModel.settings.collectAsState()
                val players by viewModel.playerConfigs.collectAsState()
                val gameState by viewModel.gameState.collectAsState()
                val rollingColor by viewModel.rollingColor.collectAsState()
                val resultPulseColor by viewModel.resultPulseColor.collectAsState()
                val activeAnimation by viewModel.activeAnimation.collectAsState()

                val stepDurationMs = when {
                    activeAnimation?.move?.kind == MoveKind.RELEASE -> MovementTiming.RELEASE_DURATION_MS.toInt()
                    settings.fastAnimations -> MovementTiming.FAST_STEP_DURATION_MS.toInt()
                    else -> MovementTiming.STEP_DURATION_MS.toInt()
                }

                when (screen) {
                    ScreenId.SPLASH -> SplashScreen(onContinue = { viewModel.navigate(ScreenId.MENU) })
                    ScreenId.MENU -> MainMenuScreen(
                        onPlaySetup = { viewModel.navigate(ScreenId.SETUP) },
                        onOpenRules = { viewModel.openRules(ScreenId.MENU) },
                        onOpenSettings = { viewModel.openSettings(ScreenId.MENU) }
                    )
                    ScreenId.SETUP -> PlayerSetupScreen(
                        initialPlayers = players,
                        onBack = { viewModel.navigate(ScreenId.MENU) },
                        onStartMatch = { viewModel.startMatch(it) }
                    )
                    ScreenId.GAMEPLAY -> gameState?.let { state ->
                        GameplayScreen(
                            gameState = state,
                            rollingColor = rollingColor,
                            resultPulseColor = resultPulseColor,
                            activeAnimation = activeAnimation,
                            stepDurationMs = stepDurationMs,
                            onRollDice = viewModel::rollDice,
                            onSelectPendingRoll = viewModel::selectPendingRoll,
                            onSelectMove = viewModel::selectMove,
                            onPause = { viewModel.setPaused(true) }
                        )
                        if (isPaused) {
                            PauseDialog(
                                onResume = { viewModel.setPaused(false) },
                                onRules = { viewModel.openRules(ScreenId.GAMEPLAY) },
                                onSettings = { viewModel.openSettings(ScreenId.GAMEPLAY) },
                                onRestart = viewModel::restartMatch,
                                onExit = {
                                    viewModel.setPaused(false)
                                    viewModel.navigate(ScreenId.MENU)
                                }
                            )
                        }
                    }
                    ScreenId.RULES -> RulesScreen(onBack = viewModel::navigateBackFromSubscreen)
                    ScreenId.SETTINGS -> SettingsScreen(
                        settings = settings,
                        onChange = viewModel::updateSettings,
                        onBack = viewModel::navigateBackFromSubscreen
                    )
                    ScreenId.WINNER -> gameState?.let { state ->
                        WinnerScreen(
                            gameState = state,
                            onPlayAgain = viewModel::restartMatch,
                            onMainMenu = { viewModel.navigate(ScreenId.MENU) }
                        )
                    }
                }
            }
        }
    }
}
