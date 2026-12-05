package com.magnetar.ludo.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.magnetar.ludo.engine.LudoEngine
import com.magnetar.ludo.model.*
import com.magnetar.ludo.ui.components.LudoBoardCanvas
import com.magnetar.ludo.ui.components.PlayerDiceStation
import com.magnetar.ludo.ui.theme.ObsidianBg
import com.magnetar.ludo.ui.theme.SolarAmber
import com.magnetar.ludo.ui.theme.StudioSurface
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(onContinue: () -> Unit) {
    LaunchedEffect(Unit) {
        delay(1500)
        onContinue()
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .clickable(onClick = onContinue),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("MAGNETAR LUDO", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.ExtraBold)
            Spacer(modifier = Modifier.height(8.dp))
            Text("Offline Pass & Play · 2–4 Players", color = Color(0xFF94A3B8), fontSize = 14.sp)
        }
    }
}

@Composable
fun MainMenuScreen(
    onPlaySetup: () -> Unit,
    onOpenRules: () -> Unit,
    onOpenSettings: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("MAGNETAR LUDO", color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(modifier = Modifier.height(8.dp))
        Text("Tactical Offline Ludo with 4 Dice & Two-Orb Blockades", color = Color(0xFF94A3B8), fontSize = 14.sp)
        Spacer(modifier = Modifier.height(32.dp))
        Button(
            onClick = onPlaySetup,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = SolarAmber)
        ) {
            Text("Play Pass & Play", color = Color(0xFF0F172A), fontWeight = FontWeight.Bold, fontSize = 16.sp)
        }
        Spacer(modifier = Modifier.height(12.dp))
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedButton(onClick = onOpenRules, modifier = Modifier.weight(1f).height(48.dp)) {
                Text("Rules", color = Color.White)
            }
            OutlinedButton(onClick = onOpenSettings, modifier = Modifier.weight(1f).height(48.dp)) {
                Text("Settings", color = Color.White)
            }
        }
    }
}

@Composable
fun PlayerSetupScreen(
    initialPlayers: List<PlayerConfig>,
    onBack: () -> Unit,
    onStartMatch: (List<PlayerConfig>) -> Unit
) {
    var players by remember { mutableStateOf(initialPlayers) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .verticalScroll(rememberScrollState())
            .padding(20.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
            TextButton(onClick = onBack) { Text("Back", color = Color(0xFFCBD5E1)) }
            Text("Player Setup", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.width(48.dp))
        }
        Spacer(modifier = Modifier.height(16.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            listOf(2, 3, 4).forEach { count ->
                val selected = players.count { it.active } == count
                Button(
                    onClick = {
                        val activeColors = when (count) {
                            2 -> setOf(PlayerColor.RED, PlayerColor.YELLOW)
                            3 -> setOf(PlayerColor.RED, PlayerColor.GREEN, PlayerColor.YELLOW)
                            else -> PlayerColor.entries.toSet()
                        }
                        players = players.map { it.copy(active = activeColors.contains(it.color)) }
                    },
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = if (selected) SolarAmber else StudioSurface)
                ) {
                    Text("$count Players", color = if (selected) Color(0xFF0F172A) else Color.White)
                }
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        players.forEach { p ->
            OutlinedTextField(
                value = p.name,
                onValueChange = { txt -> players = players.map { if (it.color == p.color) it.copy(name = txt) else it } },
                label = { Text("${p.color.displayName} (${if (p.active) "Active" else "Off"})") },
                enabled = p.active,
                singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)
            )
        }
        errorMsg?.let {
            Spacer(modifier = Modifier.height(8.dp))
            Text(it, color = Color(0xFFFB7185), fontSize = 13.sp)
        }
        Spacer(modifier = Modifier.height(20.dp))
        Button(
            onClick = {
                val active = players.filter { it.active }
                if (active.size < 2 || active.any { it.name.isBlank() }) {
                    errorMsg = "Ensure at least 2 active players with valid names."
                } else {
                    onStartMatch(players.map { it.copy(name = it.name.trim()) })
                }
            },
            modifier = Modifier.fillMaxWidth().height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = SolarAmber)
        ) {
            Text("Start Match", color = Color(0xFF0F172A), fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun GameplayScreen(
    gameState: GameState,
    rollingColor: PlayerColor?,
    resultPulseColor: PlayerColor?,
    activeAnimation: ActiveMoveAnimation?,
    stepDurationMs: Int,
    onRollDice: (PlayerColor) -> Unit,
    onSelectPendingRoll: (String) -> Unit,
    onSelectMove: (String) -> Unit,
    onPause: () -> Unit
) {
    val activePlayer = LudoEngine.getActivePlayer(gameState)
    fun player(c: PlayerColor) = gameState.players.first { it.color == c }
    fun activeOnBoard(c: PlayerColor) = gameState.tokens.values.count { it.color == c && it.progress in 0..55 }
    fun finished(c: PlayerColor) = gameState.tokens.values.count { it.color == c && it.progress == 56 }
    val isLocked = rollingColor != null || activeAnimation != null
    val usableRollIds = remember(gameState) {
        gameState.turnRolls
            .filter { LudoEngine.isRollUsableNow(gameState, it.id) }
            .map { it.id }
            .toSet()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(12.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Text("MAGNETAR LUDO", color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 16.sp)
            Text(
                text = gameState.statusMessage,
                color = if (gameState.statusMessage.contains("THREE CONSECUTIVE SIXES", ignoreCase = true)) Color(0xFFFB7185) else Color(0xFFCBD5E1),
                fontSize = 12.sp,
                fontWeight = if (gameState.statusMessage.contains("THREE CONSECUTIVE SIXES", ignoreCase = true)) FontWeight.Bold else FontWeight.Normal,
                modifier = Modifier.weight(1f).padding(horizontal = 8.dp)
            )
            OutlinedButton(onClick = onPause) { Text("Pause", fontSize = 12.sp) }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(34.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(StudioSurface)
                .padding(horizontal = 10.dp),
            contentAlignment = Alignment.CenterStart
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = if (gameState.turnRolls.isNotEmpty()) "AVAILABLE MOVES" else "TURN STATUS",
                    color = Color(0xFF94A3B8),
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold
                )
                if (gameState.turnRolls.isNotEmpty()) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        gameState.turnRolls.forEach { entry ->
                            val isSelected = entry.id == gameState.selectedRollId
                            val isUsed = entry.status == RollEntryStatus.USED
                            val isUnavailable = entry.status == RollEntryStatus.UNAVAILABLE
                            val isUsable = usableRollIds.contains(entry.id)
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(
                                        when {
                                            isSelected -> Color.White.copy(alpha = 0.16f)
                                            isUsed || isUnavailable -> Color(0xFF0F172A)
                                            else -> Color(0xFF1E293B)
                                        }
                                    )
                                    .border(
                                        1.dp,
                                        when {
                                            isSelected -> activePlayer.color.rimColor
                                            isUnavailable -> Color(0xFF881337)
                                            else -> Color(0xFF475569)
                                        },
                                        RoundedCornerShape(6.dp)
                                    )
                                    .clickable(enabled = isUsable && !isLocked) {
                                        onSelectPendingRoll(entry.id)
                                    }
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = entry.value.toString(),
                                    color = when {
                                        isSelected -> Color.White
                                        isUsed -> Color(0xFF64748B)
                                        isUnavailable -> Color(0xFFFB7185)
                                        isUsable -> Color(0xFFE2E8F0)
                                        else -> Color(0xFF64748B)
                                    },
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    textDecoration = if (isUsed || isUnavailable) TextDecoration.LineThrough else TextDecoration.None
                                )
                            }
                        }
                    }
                } else {
                    Text(
                        text = if (gameState.phase == TurnPhase.AWAITING_ROLL) "Tap active die" else "Resolving move",
                        color = Color(0xFF64748B),
                        fontSize = 11.sp
                    )
                }
            }
        }

        // Top 2 dedicated neon dice (Red top-left, Green top-right)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(PlayerColor.RED, PlayerColor.GREEN).forEach { c ->
                val p = player(c)
                val isTurn = p.active && activePlayer.color == c
                PlayerDiceStation(
                    color = c,
                    playerName = p.name,
                    value = gameState.diceValues.getValue(c),
                    participating = p.active,
                    isActive = isTurn,
                    canRoll = isTurn && gameState.phase == TurnPhase.AWAITING_ROLL && !isLocked,
                    isRolling = rollingColor == c,
                    isResultPulse = isTurn && resultPulseColor == c && (gameState.phase == TurnPhase.AWAITING_MOVE || gameState.consecutiveSixes > 0),
                    isMoving = isTurn && activeAnimation != null,
                    consecutiveSixes = if (isTurn) gameState.consecutiveSixes else 0,
                    turnRolls = if (isTurn) gameState.turnRolls else emptyList(),
                    selectedRollId = if (isTurn) gameState.selectedRollId else null,
                    activeMoveValue = if (isTurn) gameState.currentRoll else null,
                    usableRollIds = if (isTurn) usableRollIds else emptySet(),
                    pendingBonusRoll = isTurn && gameState.pendingBonusRoll,
                    activeCount = activeOnBoard(c),
                    finishedCount = finished(c),
                    onRoll = { onRollDice(c) },
                    onSelectRoll = onSelectPendingRoll,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        // Authentic 15x15 Ludo Board
        LudoBoardCanvas(
            gameState = gameState,
            activeAnimation = activeAnimation,
            stepDurationMs = stepDurationMs,
            onSelectMove = onSelectMove,
            modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp)
        )

        // Bottom 2 dedicated neon dice (Blue bottom-left, Yellow bottom-right)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(PlayerColor.BLUE, PlayerColor.YELLOW).forEach { c ->
                val p = player(c)
                val isTurn = p.active && activePlayer.color == c
                PlayerDiceStation(
                    color = c,
                    playerName = p.name,
                    value = gameState.diceValues.getValue(c),
                    participating = p.active,
                    isActive = isTurn,
                    canRoll = isTurn && gameState.phase == TurnPhase.AWAITING_ROLL && !isLocked,
                    isRolling = rollingColor == c,
                    isResultPulse = isTurn && resultPulseColor == c && (gameState.phase == TurnPhase.AWAITING_MOVE || gameState.consecutiveSixes > 0),
                    isMoving = isTurn && activeAnimation != null,
                    consecutiveSixes = if (isTurn) gameState.consecutiveSixes else 0,
                    turnRolls = if (isTurn) gameState.turnRolls else emptyList(),
                    selectedRollId = if (isTurn) gameState.selectedRollId else null,
                    activeMoveValue = if (isTurn) gameState.currentRoll else null,
                    usableRollIds = if (isTurn) usableRollIds else emptySet(),
                    pendingBonusRoll = isTurn && gameState.pendingBonusRoll,
                    activeCount = activeOnBoard(c),
                    finishedCount = finished(c),
                    onRoll = { onRollDice(c) },
                    onSelectRoll = onSelectPendingRoll,
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
fun PauseDialog(
    onResume: () -> Unit,
    onRules: () -> Unit,
    onSettings: () -> Unit,
    onRestart: () -> Unit,
    onExit: () -> Unit
) {
    Dialog(onDismissRequest = onResume) {
        Column(
            modifier = Modifier
                .clip(RoundedCornerShape(20.dp))
                .background(StudioSurface)
                .border(1.dp, Color(0xFF334155), RoundedCornerShape(20.dp))
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("Match Paused", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Button(onClick = onResume, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = SolarAmber)) {
                Text("Resume Match", color = Color(0xFF0F172A), fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = onRules, modifier = Modifier.fillMaxWidth()) { Text("Rules") }
            OutlinedButton(onClick = onSettings, modifier = Modifier.fillMaxWidth()) { Text("Settings") }
            OutlinedButton(onClick = onRestart, modifier = Modifier.fillMaxWidth()) { Text("Restart Match") }
            TextButton(onClick = onExit) { Text("Exit to Main Menu", color = Color(0xFFFB7185)) }
        }
    }
}

@Composable
fun RulesScreen(onBack: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        TextButton(onClick = onBack) { Text("Back", color = Color(0xFFCBD5E1)) }
        Text("MAGNETAR LUDO Rules", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        Text("• Six is required to release an orb from its yard.", color = Color(0xFFCBD5E1), fontSize = 14.sp)
        Text("• Exact roll is required to enter the central finish.", color = Color(0xFFCBD5E1), fontSize = 14.sp)
        Text("• Rolling a 6 saves the roll and grants an immediate extra roll. When the sequence ends on a non-six (e.g. 6 → 2 or 6 → 6 → 2), assign each saved die separately to legal token moves.", color = Color(0xFFCBD5E1), fontSize = 14.sp)
        Text("• Capturing an opponent or reaching Home grants a bonus roll after all saved dice in the sequence are resolved.", color = Color(0xFFCBD5E1), fontSize = 14.sp)
        Text("• Two consecutive sixes allow a third roll. Rolling a third consecutive six cancels all accumulated moves and passes the turn.", color = Color(0xFFCBD5E1), fontSize = 14.sp)
        Text("• Double Stack Formation: Landing on a friendly orb on an ordinary path square automatically forms a vertical two-orb stack (never on Star or Arrow squares).", color = SolarAmber, fontSize = 14.sp)
        Text("• Double Stack Movement (Even Rolls Only): A stacked pair moves together only on even rolls (2 → 1 square, 4 → 2 squares, 6 → 3 squares). Odd rolls (1, 3, 5) keep the pair locked intact; tap the pair directly on even rolls to move together.", color = SolarAmber, fontSize = 14.sp)
        Text("• Special Square Breaking: Star (★) and Arrow tiles never hold double pairs. Stopping directly on a Star or Arrow square dissolves a moving pair into independent orbs, while passing over keeps it intact.", color = SolarAmber, fontSize = 14.sp)
        Text("• Blockades & Pair Capture: Friendly orbs pass freely, while enemy singles cannot pass or capture an active double stack. Only an enemy double stack moving together can capture another active double stack.", color = SolarAmber, fontSize = 14.sp)
    }
}

@Composable
fun SettingsScreen(
    settings: GameSettings,
    onChange: (GameSettings) -> Unit,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        TextButton(onClick = onBack) { Text("Back", color = Color(0xFFCBD5E1)) }
        Text("Settings", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        SettingToggle("Sound Effects", settings.soundEnabled) { onChange(settings.copy(soundEnabled = it)) }
        SettingToggle("Tactile Vibration", settings.hapticsEnabled) { onChange(settings.copy(hapticsEnabled = it)) }
        SettingToggle("Fast Dice Roll", settings.fastAnimations) { onChange(settings.copy(fastAnimations = it)) }
        SettingToggle("Auto-Move Single Choice", settings.autoMoveSingle) { onChange(settings.copy(autoMoveSingle = it)) }
        SettingToggle("Move Destination Hints", settings.showMoveHints) { onChange(settings.copy(showMoveHints = it)) }
    }
}

@Composable
private fun SettingToggle(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(StudioSurface)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium)
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}

@Composable
fun WinnerScreen(
    gameState: GameState,
    onPlayAgain: () -> Unit,
    onMainMenu: () -> Unit
) {
    val winner = gameState.winner ?: PlayerColor.RED
    val winnerName = gameState.players.first { it.color == winner }.name
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("$winnerName Wins!", color = SolarAmber, fontSize = 32.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(modifier = Modifier.height(8.dp))
        Text("Completed in ${gameState.turnCount} turns", color = Color(0xFF94A3B8), fontSize = 14.sp)
        Spacer(modifier = Modifier.height(24.dp))
        Button(onClick = onPlayAgain, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = SolarAmber)) {
            Text("Play Again", color = Color(0xFF0F172A), fontWeight = FontWeight.Bold)
        }
        Spacer(modifier = Modifier.height(10.dp))
        OutlinedButton(onClick = onMainMenu, modifier = Modifier.fillMaxWidth()) {
            Text("Main Menu", color = Color.White)
        }
    }
}
