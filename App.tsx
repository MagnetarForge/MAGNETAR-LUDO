import { useEffect, useState } from 'react';
import { createInitialGameState } from './game/rules';
import { GameSettings, GameState, PlayerConfig, ScreenId } from './game/types';
import { GameplayScreen } from './components/GameplayScreen';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { PlayerSetup } from './components/PlayerSetup';
import { RulesScreen } from './components/RulesScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { SplashScreen } from './components/SplashScreen';
import { WinnerScreen } from './components/WinnerScreen';
import { soundEngine } from './utils/sound';
import {
  DEFAULT_PLAYERS,
  loadPlayerConfigs,
  loadSavedMatch,
  loadSettings,
  saveMatchState,
  savePlayerConfigs,
  saveSettings,
} from './utils/storage';

export default function App() {
  const isAutostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<ScreenId>(
    isAutostart ? 'gameplay' : 'splash'
  );
  const [returnScreen, setReturnScreen] = useState<ScreenId>('menu');
  const [isPaused, setIsPaused] = useState(false);

  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    soundEngine.setEnabled(loaded.soundEnabled);
    return loaded;
  });

  const [playerConfigs, setPlayerConfigs] = useState<PlayerConfig[]>(() =>
    loadPlayerConfigs()
  );

  const [savedMatch, setSavedMatch] = useState<GameState | null>(() =>
    loadSavedMatch()
  );

  const [gameState, setGameState] = useState<GameState | null>(() =>
    isAutostart ? createInitialGameState(DEFAULT_PLAYERS) : null
  );

  // Sync document.body.dataset.state for clean state inspection
  useEffect(() => {
    if (screen === 'gameplay') {
      document.body.dataset.state = isPaused ? 'paused' : 'playing';
    } else if (screen === 'winner') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = 'title';
    }
  }, [screen, isPaused]);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    soundEngine.setEnabled(next.soundEnabled);
  };

  const handleStartMatch = (players: PlayerConfig[]) => {
    setPlayerConfigs(players);
    savePlayerConfigs(players);
    const fresh = createInitialGameState(players);
    setGameState(fresh);
    setSavedMatch(fresh);
    saveMatchState(fresh);
    setIsPaused(false);
    setScreen('gameplay');
  };

  const handleUpdateGameState = (next: GameState) => {
    setGameState(next);
    if (next.phase === 'game_over') {
      setSavedMatch(null);
      saveMatchState(null);
      setScreen('winner');
    } else {
      setSavedMatch(next);
      saveMatchState(next);
    }
  };

  const handleResumeSavedMatch = () => {
    if (!savedMatch) return;
    setGameState(savedMatch);
    setIsPaused(false);
    setScreen('gameplay');
  };

  const handleOpenRules = (from: ScreenId) => {
    setReturnScreen(from);
    setScreen('rules');
  };

  const handleOpenSettings = (from: ScreenId) => {
    setReturnScreen(from);
    setScreen('settings');
  };

  const handleRestartMatch = () => {
    const activeConfig = gameState?.players ?? playerConfigs;
    const fresh = createInitialGameState(activeConfig);
    setGameState(fresh);
    setSavedMatch(fresh);
    saveMatchState(fresh);
    setIsPaused(false);
    setScreen('gameplay');
  };

  const handleExitToMenu = () => {
    setIsPaused(false);
    setScreen('menu');
  };

  return (
    <>
      {screen === 'splash' && (
        <SplashScreen onContinue={() => setScreen('menu')} />
      )}

      {screen === 'menu' && (
        <MainMenu
          hasSavedMatch={Boolean(savedMatch)}
          onPlaySetup={() => setScreen('setup')}
          onResumeMatch={handleResumeSavedMatch}
          onOpenRules={() => handleOpenRules('menu')}
          onOpenSettings={() => handleOpenSettings('menu')}
        />
      )}

      {screen === 'setup' && (
        <PlayerSetup
          initialPlayers={playerConfigs}
          onBack={() => setScreen('menu')}
          onStartMatch={handleStartMatch}
        />
      )}

      {screen === 'gameplay' && gameState && (
        <>
          <GameplayScreen
            gameState={gameState}
            settings={settings}
            isPaused={isPaused}
            onUpdateGameState={handleUpdateGameState}
            onToggleSound={() =>
              handleUpdateSettings({
                ...settings,
                soundEnabled: !settings.soundEnabled,
              })
            }
            onOpenPause={() => setIsPaused(true)}
            onOpenRules={() => handleOpenRules('gameplay')}
            onOpenSettings={() => handleOpenSettings('gameplay')}
          />
          {isPaused && (
            <PauseModal
              onResume={() => setIsPaused(false)}
              onOpenRules={() => handleOpenRules('gameplay')}
              onOpenSettings={() => handleOpenSettings('gameplay')}
              onRestart={handleRestartMatch}
              onExitMenu={handleExitToMenu}
            />
          )}
        </>
      )}

      {screen === 'rules' && (
        <RulesScreen onBack={() => setScreen(returnScreen)} />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChange={handleUpdateSettings}
          onBack={() => setScreen(returnScreen)}
        />
      )}

      {screen === 'winner' && gameState && (
        <WinnerScreen
          gameState={gameState}
          onPlayAgain={handleRestartMatch}
          onMainMenu={handleExitToMenu}
        />
      )}
    </>
  );
}
