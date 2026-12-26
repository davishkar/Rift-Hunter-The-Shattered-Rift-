import React, { useRef, useState } from 'react';
import { Footprints, Sparkles, Sword } from 'lucide-react';
import { ControlScheme, HudSnapshot, TouchInputState } from '../game/types';

interface TouchControlsProps {
  scheme: ControlScheme;
  hud: HudSnapshot;
  onMoveInput: (input: Partial<TouchInputState>) => void;
  onDodge: () => void;
  onAbility: () => void;
  onAttackTrigger: () => void;
}

const STICK_RADIUS = 52;

export const TouchControls: React.FC<TouchControlsProps> = ({
  scheme,
  hud,
  onMoveInput,
  onDodge,
  onAbility,
  onAttackTrigger,
}) => {
  const movePointerId = useRef<number | null>(null);
  const moveOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const attackPointerId = useRef<number | null>(null);
  const attackOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [attackActive, setAttackActive] = useState(false);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;
    moveOrigin.current = { x: ox, y: oy };
    setStickActive(true);
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - moveOrigin.current.x;
    const dy = clientY - moveOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, STICK_RADIUS);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 4 ? (Math.cos(ang) * clamped) / STICK_RADIUS : 0;
    const ny = dist > 4 ? (Math.sin(ang) * clamped) / STICK_RADIUS : 0;
    setKnobOffset({ x: Math.cos(ang) * clamped, y: Math.sin(ang) * clamped });
    onMoveInput({ moveX: nx, moveY: ny });
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    movePointerId.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveInput({ moveX: 0, moveY: 0 });
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    attackPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    attackOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    setAttackActive(true);
    onMoveInput({ attackHeld: true, hasAim: false });
    onAttackTrigger();
  };

  const handleAttackMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (attackPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - attackOrigin.current.x;
    const dy = e.clientY - attackOrigin.current.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) {
      onMoveInput({ hasAim: true, aimX: dx / d, aimY: dy / d });
    }
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (attackPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    attackPointerId.current = null;
    setAttackActive(false);
    onMoveInput({ attackHeld: false, hasAim: false });
  };

  const { dodgeCooldown, dodgeCooldownMax, abilityCooldown, abilityCooldownMax, dodgeReady, abilityReady } = hud.player;
  const dodgeRatio = dodgeReady ? 0 : Math.min(1, dodgeCooldown / Math.max(0.1, dodgeCooldownMax));
  const abilityRatio = abilityReady ? 0 : Math.min(1, abilityCooldown / Math.max(0.1, abilityCooldownMax));

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5">
      {/* Left Cartoon Virtual Movement Joystick */}
      <div
        className="pointer-events-auto relative w-[124px] h-[124px] rounded-full flex items-center justify-center touch-none"
        style={{
          background: stickActive ? 'rgba(56, 189, 248, 0.22)' : 'rgba(27, 40, 68, 0.45)',
          border: `3px solid ${stickActive ? '#fde047' : 'rgba(255, 253, 247, 0.35)'}`,
          boxShadow: '0 4px 0 rgba(14, 19, 36, 0.5)',
        }}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        aria-label="Movement Joystick"
      >
        <div
          className="w-13 h-13 rounded-full pointer-events-none transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            background: stickActive
              ? 'linear-gradient(180deg, #ffe066 0%, #f59e0b 100%)'
              : 'rgba(255, 253, 247, 0.4)',
            border: '3px solid #1b142c',
            boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.55)',
          }}
        />
      </div>

      {/* Right Action Buttons */}
      <div className="pointer-events-auto flex items-end gap-3">
        {/* Special Ability: Rift Nova */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onAbility();
          }}
          className="relative w-[64px] h-[64px] rounded-full flex flex-col items-center justify-center overflow-hidden cursor-pointer touch-none active:translate-y-0.5 transition-transform"
          style={{
            background: abilityReady
              ? 'linear-gradient(180deg, #c084fc 0%, #7e22ce 100%)'
              : 'rgba(27, 40, 68, 0.78)',
            border: '3px solid #1b142c',
            boxShadow: abilityReady ? '0 4px 0 #1b142c, inset 0 2px 0 rgba(255,255,255,0.4)' : '0 2px 0 #1b142c',
          }}
          aria-label="Rift Nova Special Ability"
        >
          {!abilityReady && (
            <div
              className="absolute inset-x-0 bottom-0 bg-[#0f172a]/70"
              style={{ height: `${abilityRatio * 100}%` }}
            />
          )}
          <Sparkles className={`w-5 h-5 relative z-10 ${abilityReady ? 'text-[#fffdf7]' : 'text-[#94a3b8]'}`} />
          <span className="relative z-10 text-[10px] font-display font-bold font-mono-num text-[#fffdf7]">
            {abilityReady ? 'NOVA' : `${abilityCooldown.toFixed(1)}s`}
          </span>
        </button>

        {/* Dodge Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            onDodge();
          }}
          className="relative w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center overflow-hidden cursor-pointer touch-none active:translate-y-0.5 transition-transform"
          style={{
            background: dodgeReady
              ? 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)'
              : 'rgba(27, 40, 68, 0.78)',
            border: '3px solid #1b142c',
            boxShadow: dodgeReady ? '0 4px 0 #1b142c, inset 0 2px 0 rgba(255,255,255,0.45)' : '0 2px 0 #1b142c',
          }}
          aria-label="Dodge Roll"
        >
          {!dodgeReady && (
            <div
              className="absolute inset-x-0 bottom-0 bg-[#0f172a]/70"
              style={{ height: `${dodgeRatio * 100}%` }}
            />
          )}
          <Footprints className={`w-5 h-5 relative z-10 ${dodgeReady ? 'text-[#fffdf7]' : 'text-[#94a3b8]'}`} />
          <span className="relative z-10 text-[10px] font-display font-bold font-mono-num text-[#fffdf7]">
            {dodgeReady ? 'DODGE' : `${dodgeCooldown.toFixed(1)}s`}
          </span>
        </button>

        {/* Manual Combat Dedicated Attack Button */}
        {scheme === 'manual' && (
          <button
            type="button"
            onPointerDown={handleAttackDown}
            onPointerMove={handleAttackMove}
            onPointerUp={handleAttackUp}
            onPointerCancel={handleAttackUp}
            className="relative w-[84px] h-[84px] rounded-full flex flex-col items-center justify-center cursor-pointer touch-none active:translate-y-0.5 transition-transform"
            style={{
              background: attackActive
                ? 'linear-gradient(180deg, #fef08a 0%, #f59e0b 100%)'
                : 'linear-gradient(180deg, #fde047 0%, #d97706 100%)',
              border: '3.5px solid #1b142c',
              boxShadow: '0 5px 0 #1b142c, inset 0 3px 0 rgba(255,255,255,0.55)',
            }}
            aria-label="Attack Button (Drag to Aim)"
          >
            <Sword className="w-7 h-7 text-[#1b142c]" />
            <span className="text-[11px] font-display font-bold text-[#1b142c]">ATTACK</span>
          </button>
        )}
      </div>
    </div>
  );
};
