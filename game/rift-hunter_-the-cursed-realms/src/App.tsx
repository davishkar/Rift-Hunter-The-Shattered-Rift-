import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { audio } from './game/audio';
import {
  PERMANENT_UPGRADES,
  getPermanentUpgradeCost,
  getPortraitSrc,
  getRelicById,
} from './game/data';
import { EngineEvent, GameEngine } from './game/engine';
import { getStorySceneById } from './game/story';
import {
  applyStoryRewardOnce,
  evaluateAchievements,
  loadSave,
  persistSave,
  resetSaveData,
} from './game/storage';
import {
  AchievementDef,
  ControlScheme,
  GameSettings,
  HudSnapshot,
  PermanentUpgradeDef,
  ProfilePortraitId,
  RelicDef,
  RunStatsSnapshot,
  SaveData,
  SavedActiveRunSnapshot,
  ScreenState,
  StoryRewardDef,
  StorySceneDef,
  ToastNotification,
  UpgradeDef,
} from './game/types';
import { GameHUD } from './components/GameHUD';
import {
  AchievementsScreen,
  PermanentUpgradesScreen,
  SettingsModal,
} from './components/MetaScreens';
import { PlayerProfileScreen } from './components/PlayerProfileScreen';
import {
  BossVictoryModal,
  ConfirmActionModal,
  LevelUpModal,
  PauseModal,
  RelicModal,
  ResultsModal,
} from './components/RunModals';
import { StoryJournalScreen } from './components/StoryJournalScreen';
import { StorySceneModal } from './components/StorySceneModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TutorialOverlay } from './components/TutorialOverlay';

interface ActiveStoryState {
  scene: StorySceneDef;
  reward: StoryRewardDef | null;
  afterAction: 'resume_run' | 'start_tutorial' | 'start_run' | 'to_story' | 'show_boss_victory';
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  tone: 'danger' | 'gold';
  onConfirm: () => void;
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<ScreenState>('TITLE');
  const [settingsReturnScreen, setSettingsReturnScreen] = useState<ScreenState>('TITLE');
  const [upgradesReturnScreen, setUpgradesReturnScreen] = useState<ScreenState>('TITLE');

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [upgradeChoices, setUpgradeChoices] = useState<UpgradeDef[]>([]);
  const [relicChoices, setRelicChoices] = useState<RelicDef[]>([]);
  const [runSummary, setRunSummary] = useState<RunStatsSnapshot | null>(null);
  const [activeStory, setActiveStory] = useState<ActiveStoryState | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const toastIdRef = useRef(1);

  const suspendedRunRef = useRef<SavedActiveRunSnapshot | null>(null);
  const pendingBossSummaryRef = useRef<RunStatsSnapshot | null>(null);
  const bossSceneShownThisSessionRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const pushToast = useCallback(
    (title: string, subtitle: string, tone: ToastNotification['tone'] = 'gold') => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const commitSave = useCallback(
    (mutator: (prev: SaveData) => SaveData, checkAchievements = true): AchievementDef[] => {
      const base = mutator(saveRef.current);
      if (checkAchievements) {
        const { updated, newlyUnlocked } = evaluateAchievements(base);
        saveRef.current = updated;
        persistSave(updated);
        setSave(updated);
        if (newlyUnlocked.length > 0) {
          audio.playAchievement();
          for (const ach of newlyUnlocked) {
            pushToast(`Achievement: ${ach.name}`, `+${ach.rewardShards} Rift Shards`, 'gold');
            engineRef.current?.recordUnlockedAchievement(ach);
          }
        }
        return newlyUnlocked;
      }
      saveRef.current = base;
      persistSave(base);
      setSave(base);
      return [];
    },
    [pushToast]
  );

  const triggerStoryMilestone = useCallback(
    (
      sceneId: string,
      afterAction: ActiveStoryState['afterAction'],
      milestoneId?: string,
      chapterAdvance?: 2 | 3
    ): boolean => {
      const scene = getStorySceneById(sceneId);
      if (!scene) return false;

      let grantedReward: StoryRewardDef | null = null;
      const shouldRecordMilestone =
        milestoneId && !saveRef.current.story.completedMilestones.includes(milestoneId);

      // Avoid re-triggering already completed milestones automatically
      if (milestoneId && !shouldRecordMilestone) {
        return false;
      }

      commitSave((prev) => {
        let next: SaveData = {
          ...prev,
          story: {
            ...prev.story,
            openingSeen: prev.story.openingSeen || sceneId === 'scene_opening',
            currentChapter:
              chapterAdvance && chapterAdvance > prev.story.currentChapter
                ? chapterAdvance
                : prev.story.currentChapter,
            completedMilestones:
              milestoneId && !prev.story.completedMilestones.includes(milestoneId)
                ? [...prev.story.completedMilestones, milestoneId]
                : prev.story.completedMilestones,
          },
        };

        if (scene.rewardId) {
          const { updated, granted } = applyStoryRewardOnce(next, scene.rewardId);
          next = updated;
          grantedReward = granted;
        }
        // Record any extra lore entries attached to the scene
        if (scene.loreIds && scene.loreIds.length > 0) {
          const mergedLore = Array.from(new Set([...next.story.discoveredLore, ...scene.loreIds]));
          next = {
            ...next,
            story: {
              ...next.story,
              discoveredLore: mergedLore,
            },
          };
          for (const lid of scene.loreIds) {
            engineRef.current?.recordStoryFragment(lid);
          }
        }
        return next;
      });

      if (grantedReward) {
        const g: StoryRewardDef = grantedReward;
        pushToast(`Story Reward: ${g.label}`, `+${g.shards} Rift Shards`, 'violet');
      }

      if (afterAction === 'resume_run') {
        engineRef.current?.setPaused(true);
      }

      setActiveStory({ scene, reward: grantedReward, afterAction });
      setScreen('STORY_SCENE');
      return true;
    },
    [commitSave, pushToast]
  );

  // Sync audio settings immediately on mount & change
  useEffect(() => {
    audio.applySettings(save.settings);
  }, [save.settings]);

  // Auto-save active run checkpoint if tab/app goes into background
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && engineRef.current) {
        const snap = engineRef.current.exportRunSnapshot();
        if (snap) {
          commitSave((prev) => ({ ...prev, activeRun: snap }), false);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [commitSave]);

  const startRun = useCallback((customSeed?: number | null) => {
    audio.unlockAndStartMusic();
    audio.playUiClick();
    setRunSummary(null);
    pendingBossSummaryRef.current = null;
    setScreen('PLAYING');
    engineRef.current?.startNewRun(customSeed);
  }, []);

  // Initialize decoupled Canvas GameEngine once
  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current, () => saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLevelUp: (choices) => {
        setUpgradeChoices(choices);
        setScreen('LEVEL_UP');
      },
      onRelicSelect: (choices) => {
        setRelicChoices(choices);
        setScreen('RELIC_SELECT');
      },
      onBossVictory: (summary) => {
        // If Chapter II post-boss milestone hasn't been seen yet, show scene before victory card
        if (!saveRef.current.story.completedMilestones.includes('ms_post_boss')) {
          pendingBossSummaryRef.current = summary;
          const opened = triggerStoryMilestone('scene_post_boss', 'show_boss_victory', 'ms_post_boss', 2);
          if (opened) return;
        }
        setRunSummary(summary);
        setScreen('BOSS_VICTORY');
      },
      onDefeat: (summary) => {
        setRunSummary(summary);
        setScreen('DEFEAT');
      },
      onPauseRequest: () => {
        const snap = engineRef.current?.exportRunSnapshot();
        if (snap) {
          commitSave((prev) => ({ ...prev, activeRun: snap }), false);
        }
        engineRef.current?.setPaused(true);
        setScreen('PAUSED');
      },
      onStoryTrigger: (sceneId) => {
        triggerStoryMilestone(sceneId, 'resume_run');
      },
      onTutorialFinish: (isReplay) => {
        if (!isReplay) {
          commitSave((prev) => ({ ...prev, tutorialCompleted: true }), false);
          pushToast('Training Complete!', 'Entering the Shattered Rift', 'gold');
          startRun(null);
          return;
        }

        const snap = suspendedRunRef.current;
        suspendedRunRef.current = null;
        if (snap) {
          pushToast('Tutorial Complete', 'Resuming your saved run', 'frost');
          setScreen('PLAYING');
          engineRef.current?.resumeFromSnapshot(snap);
        } else {
          setScreen('TITLE');
        }
      },
      onRunCheckpoint: (snapshot) => {
        commitSave((prev) => ({ ...prev, activeRun: snapshot }), false);
      },
      onEventProgress: (event: EngineEvent) => {
        if (event.type === 'run_started') {
          commitSave((prev) => ({
            ...prev,
            lastSeed: event.seed,
            stats: { ...prev.stats, runsStarted: prev.stats.runsStarted + 1 },
          }));
        } else if (event.type === 'enemy_killed') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              enemiesDefeated: prev.stats.enemiesDefeated + 1,
              elitesDefeated: prev.stats.elitesDefeated + (event.isElite ? 1 : 0),
              bossesDefeated: prev.stats.bossesDefeated + (event.isBoss ? 1 : 0),
              untouchedElites: prev.stats.untouchedElites + (event.untouchedElite ? 1 : 0),
              bestScore: Math.max(prev.stats.bestScore, event.score),
            },
          }));
        } else if (event.type === 'coin_collected') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              coinsEarned: prev.stats.coinsEarned + event.amount,
              bestScore: Math.max(prev.stats.bestScore, event.score),
            },
          }));
        } else if (event.type === 'attack_dodged') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              attacksDodged: prev.stats.attacksDodged + 1,
              bestScore: Math.max(prev.stats.bestScore, event.score),
            },
          }));
        } else if (event.type === 'level_reached') {
          commitSave((prev) => ({
            ...prev,
            stats: { ...prev.stats, bestRunLevel: Math.max(prev.stats.bestRunLevel, event.level) },
          }));
        } else if (event.type === 'upgrade_chosen') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              maxUpgradesInRun: Math.max(prev.stats.maxUpgradesInRun, event.totalUpgrades),
            },
          }));
        } else if (event.type === 'relic_chosen') {
          const def = getRelicById(event.relicId);
          if (def) {
            pushToast(`Relic: ${def.name}`, def.effectText, 'violet');
          }
          commitSave((prev) => ({
            ...prev,
            discoveredRelics: prev.discoveredRelics.includes(event.relicId)
              ? prev.discoveredRelics
              : [...prev.discoveredRelics, event.relicId],
          }));
        } else if (event.type === 'elite_entered') {
          commitSave((prev) => ({
            ...prev,
            story: {
              ...prev.story,
              encounteredGuardians: prev.story.encounteredGuardians.includes(event.guardianId)
                ? prev.story.encounteredGuardians
                : [...prev.story.encounteredGuardians, event.guardianId],
            },
          }));
          if (!saveRef.current.story.completedMilestones.includes('ms_guardian_bren')) {
            triggerStoryMilestone('scene_guardian_bren', 'resume_run', 'ms_guardian_bren');
          }
        } else if (event.type === 'boss_entered') {
          commitSave((prev) => ({
            ...prev,
            story: {
              ...prev.story,
              encounteredGuardians: prev.story.encounteredGuardians.includes('malakor')
                ? prev.story.encounteredGuardians
                : [...prev.story.encounteredGuardians, 'malakor'],
            },
          }));
          if (
            !bossSceneShownThisSessionRef.current &&
            !saveRef.current.story.completedMilestones.includes('ms_post_boss')
          ) {
            bossSceneShownThisSessionRef.current = true;
            triggerStoryMilestone('scene_boss_malakor', 'resume_run');
          }
        } else if (event.type === 'depth_reached') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              bestScore: Math.max(prev.stats.bestScore, event.score),
            },
          }));
          if (
            event.depth >= 2 &&
            !saveRef.current.story.completedMilestones.includes('ms_echo_memory')
          ) {
            triggerStoryMilestone('scene_echo_memory', 'resume_run', 'ms_echo_memory', 3);
          }
        } else if (event.type === 'playtime_tick') {
          commitSave(
            (prev) => ({
              ...prev,
              stats: {
                ...prev.stats,
                totalPlaytimeSeconds: prev.stats.totalPlaytimeSeconds + event.seconds,
              },
            }),
            false
          );
        } else if (event.type === 'room_cleared') {
          commitSave((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              bestRunRooms: Math.max(prev.stats.bestRunRooms, event.roomsCleared),
              highestRoomReached: Math.max(prev.stats.highestRoomReached, event.totalRoomsCleared),
              bestRunKills: Math.max(prev.stats.bestRunKills, event.kills),
              bestScore: Math.max(prev.stats.bestScore, event.score),
              challengesCompleted:
                prev.stats.challengesCompleted + (event.isChallenge ? 1 : 0),
            },
          }));

          // Trigger milestone story scenes seamlessly
          if (
            event.totalRoomsCleared >= 2 &&
            !saveRef.current.story.completedMilestones.includes('ms_first_discovery')
          ) {
            triggerStoryMilestone('scene_first_discovery', 'resume_run', 'ms_first_discovery');
          } else if (
            event.totalRoomsCleared >= 4 &&
            !saveRef.current.story.completedMilestones.includes('ms_guide_lira')
          ) {
            triggerStoryMilestone('scene_guide_lira', 'resume_run', 'ms_guide_lira', 2);
          } else if (
            event.totalRoomsCleared >= 7 &&
            !saveRef.current.story.completedMilestones.includes('ms_echo_memory')
          ) {
            triggerStoryMilestone('scene_echo_memory', 'resume_run', 'ms_echo_memory', 3);
          }
        } else if (event.type === 'run_finished') {
          commitSave((prev) => ({
            ...prev,
            shards: prev.shards + event.shardsAwarded,
            activeRun: event.won ? prev.activeRun : null,
            stats: {
              ...prev.stats,
              shardsEarned: prev.stats.shardsEarned + event.shardsAwarded,
              runsCompleted: prev.stats.runsCompleted + 1,
              runsWon: prev.stats.runsWon + (event.won ? 1 : 0),
              lowHpVictory: prev.stats.lowHpVictory + (event.lowHpVictory ? 1 : 0),
              bestRunLevel: Math.max(prev.stats.bestRunLevel, event.level),
              bestRunRooms: Math.max(prev.stats.bestRunRooms, event.roomsCleared),
              highestRoomReached: Math.max(prev.stats.highestRoomReached, event.totalRoomsCleared),
              bestRunKills: Math.max(prev.stats.bestRunKills, event.kills),
              bestScore: Math.max(prev.stats.bestScore, event.score),
              fastestBossSeconds:
                event.won &&
                (prev.stats.fastestBossSeconds === null || event.elapsed < prev.stats.fastestBossSeconds)
                  ? event.elapsed
                  : prev.stats.fastestBossSeconds,
            },
          }));
        }
      },
    });

    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
      audio.stopAll();
    };
  }, [commitSave, pushToast, startRun, triggerStoryMilestone]);

  const handlePlayOrContinue = useCallback(() => {
    audio.unlockAndStartMusic();
    audio.playUiClick();

    if (saveRef.current.activeRun) {
      setRunSummary(null);
      setScreen('PLAYING');
      engineRef.current?.resumeFromSnapshot(saveRef.current.activeRun);
      return;
    }

    if (!saveRef.current.story.openingSeen) {
      triggerStoryMilestone(
        'scene_opening',
        saveRef.current.tutorialCompleted ? 'start_run' : 'start_tutorial',
        'ms_opening'
      );
      return;
    }

    if (!saveRef.current.tutorialCompleted) {
      setScreen('PLAYING');
      engineRef.current?.startTutorial(false);
      return;
    }

    startRun(null);
  }, [startRun, triggerStoryMilestone]);

  const handleRequestNewRunOverwrite = useCallback(() => {
    audio.playUiClick();
    setConfirmDialog({
      title: 'Start a New Run?',
      message:
        'Your current saved run will be discarded. Permanent upgrades, achievements, story progress, and local records remain completely safe.',
      confirmLabel: 'Abandon & Start New',
      tone: 'danger',
      onConfirm: () => {
        setConfirmDialog(null);
        commitSave((prev) => ({ ...prev, activeRun: null }), false);
        startRun(null);
      },
    });
  }, [commitSave, startRun]);

  const handleReplayTutorial = useCallback(() => {
    audio.unlockAndStartMusic();
    audio.playUiClick();

    // Safely suspend live run or existing saved run snapshot so nothing is lost
    const liveSnap = engineRef.current?.exportRunSnapshot();
    const fallbackSnap = saveRef.current.activeRun;
    const toSuspend = liveSnap || fallbackSnap || null;
    suspendedRunRef.current = toSuspend;
    if (liveSnap) {
      commitSave((prev) => ({ ...prev, activeRun: liveSnap }), false);
    }

    setScreen('PLAYING');
    engineRef.current?.startTutorial(true);
  }, [commitSave]);

  const handleFinishStoryScene = useCallback(() => {
    audio.playUiClick();
    const current = activeStory;
    setActiveStory(null);
    if (!current) {
      setScreen('TITLE');
      return;
    }

    switch (current.afterAction) {
      case 'start_tutorial':
        audio.unlockAndStartMusic();
        setScreen('PLAYING');
        engineRef.current?.startTutorial(false);
        break;
      case 'start_run':
        startRun(null);
        break;
      case 'resume_run':
        setScreen('PLAYING');
        engineRef.current?.resumeAfterStory();
        break;
      case 'show_boss_victory':
        if (pendingBossSummaryRef.current) {
          setRunSummary(pendingBossSummaryRef.current);
          pendingBossSummaryRef.current = null;
          setScreen('BOSS_VICTORY');
        } else {
          setScreen('TITLE');
        }
        break;
      case 'to_story':
      default:
        setScreen('STORY');
        break;
    }
  }, [activeStory, startRun]);

  const updateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      audio.playUiClick();
      commitSave(
        (prev) => ({
          ...prev,
          settings: { ...prev.settings, ...partial },
        }),
        false
      );
    },
    [commitSave]
  );

  const handleToggleScheme = useCallback(
    (scheme: ControlScheme) => {
      updateSettings({ controlScheme: scheme });
    },
    [updateSettings]
  );

  const handleResetSave = useCallback(() => {
    audio.playUiClick();
    suspendedRunRef.current = null;
    engineRef.current?.stopRun();
    const fresh = resetSaveData();
    saveRef.current = fresh;
    setSave(fresh);
    setScreen('TITLE');
    pushToast('Profile Reset', 'Fresh local progress created', 'frost');
  }, [pushToast]);

  const handleBuyPermanentUpgrade = useCallback(
    (id: PermanentUpgradeDef['id']) => {
      const def = PERMANENT_UPGRADES.find((u) => u.id === id);
      if (!def) return;
      const cur = saveRef.current.permanentUpgrades[id] || 0;
      if (cur >= def.maxLevel) return;
      const cost = getPermanentUpgradeCost(def, cur);
      if (saveRef.current.shards < cost) return;

      audio.playLevelUp();
      commitSave(
        (prev) => ({
          ...prev,
          shards: prev.shards - cost,
          permanentUpgrades: {
            ...prev.permanentUpgrades,
            [id]: cur + 1,
          },
          stats: {
            ...prev.stats,
            shardsSpent: prev.stats.shardsSpent + cost,
          },
        }),
        false
      );
    },
    [commitSave]
  );

  const handleSelectPortrait = useCallback(
    (id: ProfilePortraitId) => {
      if (!saveRef.current.profile.unlockedPortraitIds.includes(id)) return;
      audio.playUiClick();
      commitSave(
        (prev) => ({
          ...prev,
          profile: { ...prev.profile, selectedPortraitId: id },
        }),
        false
      );
    },
    [commitSave]
  );

  const handleSelectTitle = useCallback(
    (id: string) => {
      if (!saveRef.current.profile.unlockedTitleIds.includes(id)) return;
      audio.playUiClick();
      commitSave(
        (prev) => ({
          ...prev,
          profile: { ...prev.profile, selectedTitleId: id },
        }),
        false
      );
    },
    [commitSave]
  );

  const openSettingsFrom = (from: ScreenState) => {
    audio.playUiClick();
    setSettingsReturnScreen(from);
    setScreen('SETTINGS');
  };

  const openUpgradesFrom = (from: ScreenState) => {
    audio.playUiClick();
    setUpgradesReturnScreen(from);
    setScreen('UPGRADES');
  };

  const exitToTitle = (clearActiveRun = false) => {
    audio.playUiClick();
    if (clearActiveRun) {
      commitSave((prev) => ({ ...prev, activeRun: null }), false);
    } else {
      const snap = engineRef.current?.exportRunSnapshot();
      if (snap) {
        commitSave((prev) => ({ ...prev, activeRun: snap }), false);
      }
    }
    engineRef.current?.stopRun();
    setScreen('TITLE');
  };

  const isInRun =
    screen === 'PLAYING' ||
    screen === 'PAUSED' ||
    screen === 'LEVEL_UP' ||
    screen === 'RELIC_SELECT' ||
    screen === 'DEFEAT' ||
    screen === 'BOSS_VICTORY' ||
    (screen === 'STORY_SCENE' &&
      (activeStory?.afterAction === 'resume_run' || activeStory?.afterAction === 'show_boss_victory')) ||
    (screen === 'SETTINGS' && settingsReturnScreen === 'PAUSED');

  const activePortraitSrc = getPortraitSrc(save.profile.selectedPortraitId);
  const activePortraitIsCrest = save.profile.selectedPortraitId === 'heart';

  return (
    <main className="relative w-screen h-dvh overflow-hidden bg-[#132238]">
      {/* Isolated always-mounted gameplay canvas */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full block ${isInRun ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Active Gameplay HUD & Dual Touch Controls */}
      {isInRun && hud && (
        <>
          <GameHUD
            hud={hud}
            muted={save.settings.muted}
            toasts={toasts}
            portraitSrc={activePortraitSrc}
            portraitIsCrest={activePortraitIsCrest}
            onPause={() => {
              const snap = engineRef.current?.exportRunSnapshot();
              if (snap) {
                commitSave((prev) => ({ ...prev, activeRun: snap }), false);
              }
              engineRef.current?.setPaused(true);
              setScreen('PAUSED');
            }}
            onToggleMute={() => updateSettings({ muted: !save.settings.muted })}
          />

          {screen === 'PLAYING' && (
            <TouchControls
              scheme={save.settings.controlScheme}
              hud={hud}
              onMoveInput={(inp) => engineRef.current?.setTouchInput(inp)}
              onDodge={() => engineRef.current?.triggerDodge()}
              onAbility={() => engineRef.current?.triggerAbility()}
              onAttackTrigger={() => engineRef.current?.triggerAttack()}
            />
          )}
        </>
      )}

      {/* Interactive 8-Step Tutorial Overlay */}
      {screen === 'PLAYING' && hud?.isTutorial && hud.tutorial && (
        <TutorialOverlay
          tutorial={hud.tutorial}
          onAdvance={() => engineRef.current?.advanceTutorialStep()}
          onSkip={() => engineRef.current?.skipTutorial()}
        />
      )}

      {/* 1. Main Menu / Title Screen */}
      {screen === 'TITLE' && (
        <TitleScreen
          save={save}
          onPlayOrContinue={handlePlayOrContinue}
          onNewRunRequest={handleRequestNewRunOverwrite}
          onNavigate={(next) => {
            audio.playUiClick();
            if (next === 'SETTINGS') openSettingsFrom('TITLE');
            else if (next === 'UPGRADES') openUpgradesFrom('TITLE');
            else if (next === 'CHARACTER') setScreen('PROFILE');
            else setScreen(next);
          }}
        />
      )}

      {/* 2. Settings Modal */}
      {screen === 'SETTINGS' && (
        <SettingsModal
          settings={save.settings}
          lastSeed={save.lastSeed}
          hasActiveRun={Boolean(save.activeRun || settingsReturnScreen === 'PAUSED')}
          onUpdate={updateSettings}
          onReplayTutorial={handleReplayTutorial}
          onResetSave={handleResetSave}
          onClose={() => {
            audio.playUiClick();
            setScreen(settingsReturnScreen);
          }}
        />
      )}

      {/* 3. Player Profile & Persistent Records */}
      {(screen === 'PROFILE' || screen === 'CHARACTER') && (
        <PlayerProfileScreen
          save={save}
          onSelectPortrait={handleSelectPortrait}
          onSelectTitle={handleSelectTitle}
          onStartSeededRun={(seed) => {
            if (save.activeRun) {
              setConfirmDialog({
                title: 'Replace Saved Run?',
                message: 'Launching a seeded run will replace your current saved run snapshot.',
                confirmLabel: 'Launch Seeded Run',
                tone: 'danger',
                onConfirm: () => {
                  setConfirmDialog(null);
                  commitSave((prev) => ({ ...prev, activeRun: null }), false);
                  startRun(seed);
                },
              });
            } else {
              startRun(seed);
            }
          }}
          onOpenUpgrades={() => openUpgradesFrom('PROFILE')}
          onOpenStory={() => {
            audio.playUiClick();
            setScreen('STORY');
          }}
          onResetProfile={handleResetSave}
          onBack={() => {
            audio.playUiClick();
            setScreen('TITLE');
          }}
        />
      )}

      {/* 4. Story Campaign Journal */}
      {screen === 'STORY' && (
        <StoryJournalScreen
          save={save}
          onReplayScene={(sceneId) => {
            const scene = getStorySceneById(sceneId);
            if (!scene) return;
            audio.playUiClick();
            setActiveStory({ scene, reward: null, afterAction: 'to_story' });
            setScreen('STORY_SCENE');
          }}
          onBack={() => {
            audio.playUiClick();
            setScreen('TITLE');
          }}
        />
      )}

      {/* 5. Permanent Upgrades Screen */}
      {screen === 'UPGRADES' && (
        <PermanentUpgradesScreen
          save={save}
          onBuy={handleBuyPermanentUpgrade}
          onBack={() => {
            audio.playUiClick();
            setScreen(upgradesReturnScreen);
          }}
        />
      )}

      {/* 6. Achievement Collection Screen */}
      {screen === 'ACHIEVEMENTS' && (
        <AchievementsScreen
          save={save}
          onBack={() => {
            audio.playUiClick();
            setScreen('TITLE');
          }}
        />
      )}

      {/* 7. Level-Up Selection Modal */}
      {screen === 'LEVEL_UP' && hud && (
        <>
          {hud.isTutorial && (
            <div className="pointer-events-none fixed top-3 inset-x-0 z-40 flex justify-center px-4">
              <div className="bg-[#1b2844]/95 border-2 border-[#fbbf24] rounded-2xl px-4 py-1.5 text-xs font-display font-bold text-[#ffe066]">
                Tutorial Step 6/8 — Pick any upgrade card to strengthen your hero
              </div>
            </div>
          )}
          <LevelUpModal
            level={hud.player.level}
            choices={upgradeChoices}
            currentStacks={hud.activeUpgrades}
            onSelect={(id) => {
              setScreen('PLAYING');
              engineRef.current?.applyUpgrade(id);
            }}
          />
        </>
      )}

      {/* 8. Cursed Relic Selection Modal */}
      {screen === 'RELIC_SELECT' && hud && (
        <RelicModal
          choices={relicChoices}
          ownedRelics={hud.activeRelics}
          onSelect={(id) => {
            setScreen('PLAYING');
            engineRef.current?.applyRelic(id);
          }}
        />
      )}

      {/* 9. Pause Menu */}
      {screen === 'PAUSED' && hud && (
        <PauseModal
          controlScheme={save.settings.controlScheme}
          seed={hud.seed}
          onResume={() => {
            audio.playUiClick();
            setScreen('PLAYING');
            engineRef.current?.setPaused(false);
          }}
          onRestart={() => {
            setConfirmDialog({
              title: 'Restart This Run?',
              message:
                'Starting over will discard this run’s current floor and build. Your permanent upgrades and records are kept.',
              confirmLabel: 'Restart Run',
              tone: 'danger',
              onConfirm: () => {
                setConfirmDialog(null);
                commitSave((prev) => ({ ...prev, activeRun: null }), false);
                startRun(null);
              },
            });
          }}
          onToggleScheme={handleToggleScheme}
          onOpenSettings={() => openSettingsFrom('PAUSED')}
          onExitMenu={() => {
            if (hud.isTutorial && suspendedRunRef.current) {
              const restored = suspendedRunRef.current;
              suspendedRunRef.current = null;
              commitSave((prev) => ({ ...prev, activeRun: restored }), false);
              engineRef.current?.stopRun();
              setScreen('TITLE');
              return;
            }
            exitToTitle(hud.isTutorial);
          }}
        />
      )}

      {/* 10. Death / Results Screen */}
      {screen === 'DEFEAT' && runSummary && (
        <ResultsModal
          summary={runSummary}
          onRetry={() => startRun(null)}
          onOpenUpgrades={() => {
            engineRef.current?.stopRun();
            openUpgradesFrom('TITLE');
          }}
          onExitMenu={() => exitToTitle(true)}
        />
      )}

      {/* 11. Boss Victory & Endless Continuation */}
      {screen === 'BOSS_VICTORY' && runSummary && (
        <BossVictoryModal
          summary={runSummary}
          onContinueDeeper={() => {
            audio.playUiClick();
            setRunSummary(null);
            setScreen('PLAYING');
            engineRef.current?.continueEndlessFloor();
          }}
          onOpenUpgrades={() => {
            commitSave((prev) => ({ ...prev, activeRun: null }), false);
            engineRef.current?.stopRun();
            openUpgradesFrom('TITLE');
          }}
          onExitMenu={() => exitToTitle(true)}
        />
      )}

      {/* 12. Illustrated Story Scene Overlay */}
      {screen === 'STORY_SCENE' && activeStory && (
        <StorySceneModal
          scene={activeStory.scene}
          grantedReward={activeStory.reward}
          onFinish={handleFinishStoryScene}
        />
      )}

      {/* Reusable Intentional Confirmation Modal */}
      {confirmDialog && (
        <ConfirmActionModal
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          tone={confirmDialog.tone}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => {
            audio.playUiClick();
            setConfirmDialog(null);
          }}
        />
      )}

      {/* Landscape-only guard overlay for narrow portrait phones */}
      <div className="hidden max-md:portrait:flex fixed inset-0 z-50 bg-[#132238] flex-col items-center justify-center p-8 text-center gap-4">
        <div
          className="w-16 h-16 rounded-2xl bg-[#21304f] border-[3px] border-[#12182b] flex items-center justify-center"
          style={{ boxShadow: '0 4px 0 #12182b' }}
        >
          <RotateCw className="w-8 h-8 text-[#fbbf24]" />
        </div>
        <h2
          className="font-display text-2xl font-bold text-[#fffdf7]"
          style={{ textShadow: '0 2px 0 #12182b' }}
        >
          Rotate to Landscape
        </h2>
        <p className="text-sm text-[#c7d6ee] font-medium max-w-xs">
          Rift Hunter: The Shattered Rift is designed exclusively for landscape play. Turn your device sideways to enter the rift.
        </p>
      </div>
    </main>
  );
}
