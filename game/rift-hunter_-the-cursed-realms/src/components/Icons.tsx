import React from 'react';
import {
  Clock,
  Crosshair,
  Crown,
  Droplets,
  Footprints,
  Hammer,
  Heart,
  Leaf,
  Magnet,
  Shield,
  Sparkles,
  Sword,
  Wind,
  Zap,
} from 'lucide-react';
import { RelicDef, UpgradeDef } from '../game/types';

export const RiftHunterLockup: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 430 132"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Rift Hunter: The Shattered Rift"
  >
    <defs>
      <linearGradient id="rhCartoonGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fff3a3" />
        <stop offset="48%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#ea580c" />
      </linearGradient>
      <linearGradient id="rhCartoonTeal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#2dd4bf" />
        <stop offset="50%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#c084fc" />
      </linearGradient>
    </defs>

    {/* Chunky cartoon crystal diamond crest */}
    <path
      d="M215 6L230 22L215 38L200 22L215 6Z"
      fill="url(#rhCartoonTeal)"
      stroke="#1b142c"
      strokeWidth="4.5"
      strokeLinejoin="round"
    />
    <path d="M215 11L222 22L215 22Z" fill="#fffdf7" opacity="0.7" />
    <path d="M132 22H188" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" opacity="0.85" />
    <path d="M242 22H298" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" opacity="0.85" />

    {/* Main Display Wordmark with bold dark cartoon outline */}
    <text
      x="215"
      y="84"
      textAnchor="middle"
      stroke="#1b142c"
      strokeWidth="12"
      strokeLinejoin="round"
      paintOrder="stroke fill"
      fill="url(#rhCartoonGold)"
      style={{
        fontFamily: '"Fredoka", "Nunito", sans-serif',
        fontSize: '50px',
        fontWeight: 700,
        letterSpacing: '0.04em',
      }}
    >
      RIFT HUNTER
    </text>

    {/* Playful pill ribbon subtitle */}
    <rect
      x="88"
      y="96"
      width="254"
      height="26"
      rx="13"
      fill="#1b2844"
      stroke="#1b142c"
      strokeWidth="3.5"
    />
    <text
      x="215"
      y="114"
      textAnchor="middle"
      fill="#fffdf7"
      style={{
        fontFamily: '"Fredoka", "Nunito", sans-serif',
        fontSize: '13.5px',
        fontWeight: 600,
        letterSpacing: '0.14em',
      }}
    >
      THE SHATTERED RIFT
    </text>
  </svg>
);

export const UpgradeIcon: React.FC<{ icon: UpgradeDef['icon']; className?: string }> = ({
  icon,
  className = 'w-5 h-5',
}) => {
  switch (icon) {
    case 'sword':
      return <Sword className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'target':
      return <Crosshair className={className} />;
    case 'dodge':
      return <Footprints className={className} />;
    case 'blood':
      return <Droplets className={className} />;
    case 'pierce':
      return <Sparkles className={className} />;
    case 'magnet':
      return <Magnet className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'hammer':
      return <Hammer className={className} />;
    case 'leaf':
      return <Leaf className={className} />;
  }
};

/**
 * Custom cartoon illustrated SVG emblems for each cursed relic.
 */
export const RelicIcon: React.FC<{ icon: RelicDef['icon']; className?: string }> = ({
  icon,
  className = 'w-6 h-6',
}) => {
  switch (icon) {
    case 'blood_echo':
      // Crimson heart energy emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <path
            d="M16 27S5 20.4 5 12.2C5 8.5 7.9 6 11.1 6c2.2 0 3.9 1.2 4.9 2.9C17 7.2 18.7 6 20.9 6 24.1 6 27 8.5 27 12.2 27 20.4 16 27 16 27Z"
            fill="#ff5c72"
            stroke="#1b142c"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M10.5 11.5c.8-1.4 2.1-1.9 3.2-1.6" stroke="#fffdf7" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 14l-2 4h4l-2 4" stroke="#fde047" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'storm_chain':
      // Electric blue lightning emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <path
            d="M19 3L7 17h7l-2 12 13-15h-7l1-11Z"
            fill="#38bdf8"
            stroke="#1b142c"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path d="M17.2 8.5L11.5 15h4l-.8 6" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'voidstep':
      // Violet shadow footprint emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <ellipse cx="14.5" cy="19" rx="5.5" ry="7.2" fill="#c084fc" stroke="#1b142c" strokeWidth="2.5" transform="rotate(-12 14.5 19)" />
          <circle cx="11" cy="8.5" r="2.6" fill="#e9d5ff" stroke="#1b142c" strokeWidth="2" />
          <circle cx="16.5" cy="6.8" r="2.4" fill="#e9d5ff" stroke="#1b142c" strokeWidth="2" />
          <circle cx="21.2" cy="9" r="2.1" fill="#e9d5ff" stroke="#1b142c" strokeWidth="2" />
        </svg>
      );
    case 'soul_forge':
      // Golden-green soul flame emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <path
            d="M16 4c1 5 6 7 6 13.5 0 4.6-2.9 8.5-6 8.5s-6-3.9-6-8.5C10 13.5 12 11 13.5 9c.2 2.2 1.2 3.1 2.1 3.3C15 9.5 15.2 6.8 16 4Z"
            fill="#34d399"
            stroke="#1b142c"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M16 14c1.6 1.8 2.8 3.2 2.8 5.2a2.8 2.8 0 0 1-5.6 0c0-2 1.2-3.4 2.8-5.2Z"
            fill="#fde047"
          />
        </svg>
      );
    case 'greed_sigil':
      // Ornate gold coin / treasure rune emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <circle cx="16" cy="16" r="11" fill="#fbbf24" stroke="#1b142c" strokeWidth="2.6" />
          <circle cx="16" cy="16" r="7.5" fill="#f59e0b" stroke="#fff3a3" strokeWidth="1.5" />
          <path d="M16 10.5l3.5 5.5-3.5 5.5-3.5-5.5L16 10.5Z" fill="#fffdf7" stroke="#1b142c" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'cinder_heart':
      // Blazing amber-orange ember heart emblem
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className}>
          <path
            d="M16 3c1.5 4.2 5 6.4 7 9.6 2 3.2 2.2 7.4-.5 10.7-1.9 2.3-4.3 3.7-6.5 3.7s-4.6-1.4-6.5-3.7c-2.7-3.3-2.5-7.5-.5-10.7 1.2-2 2.5-3.4 3.5-5.2.3 2 .9 3.1 2 3.6.5-2.6 1.1-5.2 1.5-8Z"
            fill="#fb923c"
            stroke="#1b142c"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="19.5" r="4" fill="#fde047" />
        </svg>
      );
  }
};
