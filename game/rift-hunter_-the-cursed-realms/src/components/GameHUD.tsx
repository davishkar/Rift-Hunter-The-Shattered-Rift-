import React from 'react';
import { Coins, Flame, Pause, Trophy, Volume2, VolumeX } from 'lucide-react';
import { ASSET_PATHS, HudSnapshot, ToastNotification } from '../game/types';
import { getRelicById } from '../game/data';
import { RelicIcon } from './Icons';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  toasts: ToastNotification[];
  portraitSrc?: string;
  portraitIsCrest?: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  toasts,
  portraitSrc = ASSET_PATHS.hunterPortrait,
  portraitIsCrest = false,
  onPause,
  onToggleMute,
}) => {
  const { player, boss, minimap } = hud;
  const hpPct = Math.max(0, Math.min(100, (player.hp / Math.max(1, player.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (player.xp / Math.max(1, player.xpToNext)) * 100));

  const minX = Math.min(...minimap.map((m) => m.gx));
  const minY = Math.min(...minimap.map((m) => m.gy));
  const maxX = Math.max(...minimap.map((m) => m.gx));
  const maxY = Math.max(...minimap.map((m) => m.gy));
  const cols = maxX - minX + 1;
  const rows = maxY - minY + 1;
  const cell = 14;
  const gap = 5;
  const mapW = cols * cell + (cols - 1) * gap + 14;
  const mapH = rows * cell + (rows - 1) * gap + 14;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Chunky Cartoon Hero Status Cluster */}
        <div className="flex items-center gap-2.5 bg-[#1b2844]/92 border-[2.5px] border-[#12182b] shadow-[0_4px_0_rgba(14,19,36,0.75)] rounded-2xl px-2.5 py-2">
          <div className="relative w-12 h-12 rounded-xl overflow-hidden border-[2.5px] border-[#fbbf24] shrink-0 bg-[#27385c]">
            <img
              src={portraitSrc}
              alt="Hunter"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover ${portraitIsCrest ? 'scale-110' : ''}`}
            />
            <div className="absolute -bottom-0.5 -right-0.5 bg-[#fbbf24] text-[#1b142c] border-2 border-[#1b142c] rounded-md px-1 text-[10px] font-extrabold font-mono-num leading-tight">
              {player.level}
            </div>
          </div>

          <div className="flex flex-col gap-1 min-w-[148px] sm:min-w-[180px]">
            {/* HP Bar */}
            <div className="flex items-center justify-between text-[11px] leading-none font-bold">
              <span className="text-[#fffdf7]">HP</span>
              <span className="font-mono-num text-[#fffdf7]">
                {player.hp}/{player.maxHp}
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#11192c] overflow-hidden border-2 border-[#12182b]">
              <div
                className="h-full bg-gradient-to-b from-[#ff7a8b] to-[#f43f5e] transition-all duration-100 rounded-full"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            {/* XP Bar */}
            <div className="w-full h-2 rounded-full bg-[#11192c] overflow-hidden border-[1.5px] border-[#12182b]">
              <div
                className="h-full bg-gradient-to-b from-[#7dd3fc] to-[#0ea5e9] transition-all duration-150 rounded-full"
                style={{ width: `${xpPct}%` }}
              />
            </div>

            {/* Compact Run Stats */}
            <div className="flex items-center gap-2.5 text-[11px] font-bold text-[#d7e6ff] font-mono-num pt-0.5">
              <span className="flex items-center gap-1 text-[#fde047]">
                <Coins className="w-3.5 h-3.5" />
                {player.coins}
              </span>
              <span aria-hidden="true" className="opacity-40">·</span>
              <span>{hud.runKills} Slain</span>
              {hud.activeRelics.length > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <div className="flex items-center gap-1">
                    {hud.activeRelics.map((rid) => {
                      const r = getRelicById(rid);
                      if (!r) return null;
                      return (
                        <span key={rid} title={r.name} className="inline-flex">
                          <RelicIcon icon={r.icon} className="w-4 h-4" />
                        </span>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Live Score & Combo Counter (hidden during isolated tutorial) */}
          {!hud.isTutorial && (
            <div className="hidden sm:flex flex-col items-end justify-center border-l-2 border-[#12182b]/70 pl-2.5 min-w-[78px]">
              <div className="flex items-center gap-1 text-[10px] font-bold text-[#9fb6d9] uppercase leading-none">
                <Trophy className="w-3 h-3 text-[#fde047]" />
                <span>Score</span>
              </div>
              <div
                className="font-display text-sm font-bold text-[#ffe066] font-mono-num leading-tight mt-0.5"
                style={{ textShadow: '0 1.5px 0 #12182b' }}
              >
                {hud.score.toLocaleString()}
              </div>
              {hud.combo > 1.01 ? (
                <div className="w-full mt-0.5 flex flex-col items-end gap-0.5">
                  <span className="text-[10px] font-display font-bold text-[#38bdf8] flex items-center gap-0.5 leading-none">
                    <Flame className="w-2.5 h-2.5" />
                    {hud.combo.toFixed(1)}x
                  </span>
                  <div className="w-full h-1 rounded-full bg-[#10192b] overflow-hidden">
                    <div
                      className="h-full bg-[#38bdf8] rounded-full"
                      style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <span className="text-[9px] font-bold text-[#8fa6c9] font-mono-num leading-tight">
                  F{hud.floorNumber}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Boss Bar or Room Header */}
        <div className="flex flex-col items-center gap-1.5 flex-1 max-w-md pt-0.5">
          {boss ? (
            <div className="w-full bg-[#24163b]/95 border-[3px] border-[#1b142c] shadow-[0_4px_0_rgba(14,19,36,0.75)] rounded-2xl px-4 py-2">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-display font-bold tracking-wide text-[#fde047]">
                  {boss.name}
                </span>
                <span className="text-[11px] font-bold font-mono-num text-[#f5d0fe]">
                  {boss.hp}/{boss.maxHp}
                </span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-[#130c24] overflow-hidden border-2 border-[#1b142c]">
                <div
                  className="h-full bg-gradient-to-r from-[#f43f5e] via-[#c084fc] to-[#fbbf24] transition-all duration-100 rounded-full"
                  style={{ width: `${Math.max(0, (boss.hp / Math.max(1, boss.maxHp)) * 100)}%` }}
                />
              </div>
              <div className="text-[11px] text-center font-semibold text-[#e9d5ff] mt-0.5">
                {boss.subtitle}
              </div>
            </div>
          ) : !hud.isTutorial ? (
            <div className="flex flex-col items-center bg-[#1b2844]/85 border-2 border-[#12182b] rounded-xl px-3.5 py-1 shadow-[0_3px_0_rgba(14,19,36,0.65)]">
              <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-[#fffdf7] flex items-center gap-2">
                <span>{hud.roomName}</span>
                {hud.activeGuardianName && (
                  <span className="text-[11px] font-display font-bold text-[#4ade80]">
                    · {hud.activeGuardianName}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] font-bold text-[#c7d6ee] font-mono-num">
                <span className="text-[#fde047]">F{hud.floorNumber}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {hud.roomsCleared}/{hud.totalRooms} Cleared
                </span>
                {hud.roomModifier.id !== 'none' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: hud.roomModifier.accent }}>{hud.roomModifier.name}</span>
                  </>
                )}
                {!hud.roomCleared && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#ff7a8b]">{hud.enemiesRemaining} Left</span>
                  </>
                )}
              </div>
            </div>
          ) : null}

          {/* Friendly Bouncy Achievement / Relic Toasts */}
          <div className="flex flex-col gap-1.5 w-full items-center mt-1">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="rf-toast bg-[#27385c] border-[2.5px] border-[#fbbf24] shadow-[0_4px_0_#12182b] rounded-2xl px-4 py-2 text-center"
              >
                <div className="text-xs font-display font-bold text-[#fde047]">{t.title}</div>
                <div className="text-[11px] font-semibold text-[#fffdf7]">{t.subtitle}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Top-Right: Rounded Minimap & Icon Buttons */}
        <div className="flex items-start gap-2">
          <div className="hidden sm:flex flex-col items-end gap-1">
            <div
              className="relative bg-[#1b2844]/90 border-[2.5px] border-[#12182b] shadow-[0_4px_0_rgba(14,19,36,0.72)] rounded-xl"
              style={{ width: mapW, height: mapH }}
              aria-label="Dungeon Minimap"
            >
              {minimap.map((m) => {
                const x = 7 + (m.gx - minX) * (cell + gap);
                const y = 7 + (m.gy - minY) * (cell + gap);
                const bg = m.current
                  ? '#fffdf7'
                  : m.type === 'boss'
                    ? '#f43f5e'
                    : m.type === 'elite'
                      ? '#fbbf24'
                      : m.type === 'treasure'
                        ? '#fde047'
                        : m.cleared
                          ? '#2dd4bf'
                          : m.visited
                            ? '#60a5fa'
                            : '#334155';
                return (
                  <div
                    key={m.id}
                    className="absolute rounded-[5px] border-[2px]"
                    style={{
                      left: x,
                      top: y,
                      width: cell,
                      height: cell,
                      backgroundColor: bg,
                      borderColor: '#12182b',
                      opacity: m.visited || m.type === 'boss' ? 1 : 0.72,
                    }}
                  />
                );
              })}
            </div>
            <div className="text-[10px] font-bold text-[#e2edff] font-mono-num">
              Seed #{hud.seed}
            </div>
          </div>

          <div className="pointer-events-auto flex flex-col gap-2">
            <button
              type="button"
              onClick={onPause}
              className="rf-btn-secondary w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
              aria-label="Pause Game"
            >
              <Pause className="w-4 h-4 text-[#fffdf7]" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="rf-btn-secondary w-11 h-11 rounded-xl flex items-center justify-center cursor-pointer"
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#ff5c72]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#fbbf24]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Center: Friendly Diegetic Hint */}
      <div className="flex justify-center pb-1">
        {(hud.tutorialHint || hud.portalPrompt) && (
          <div className="bg-[#1b2844]/92 border-[2.5px] border-[#12182b] shadow-[0_3px_0_rgba(14,19,36,0.7)] rounded-xl px-4 py-1.5 text-xs font-bold text-[#fffdf7]">
            {hud.tutorialHint || hud.portalPrompt}
          </div>
        )}
      </div>
    </div>
  );
};
