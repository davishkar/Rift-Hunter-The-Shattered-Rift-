import React, { useEffect, useRef } from 'react';

/**
 * Lightweight animated 2D cartoon idle showcase of the Rift Hunter
 * standing on a floating mossy rune island for the Main Menu.
 */
export const HeroShowcaseCanvas: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const motes = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      radius: 68 + (i % 3) * 24,
      height: (i % 5) * 28 - 40,
      speed: 0.45 + (i % 4) * 0.14,
      size: 2.5 + (i % 3) * 1.4,
      color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#38bdf8' : '#c084fc',
    }));

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.56;
      const floatY = Math.sin(t * 2.1) * 5.5;
      const breathe = Math.sin(t * 3.1) * 2.6;
      const capeWave = Math.sin(t * 3.8) * 9;

      // Soft portal halo glow behind hero
      const halo = ctx.createRadialGradient(cx, cy - 18 + floatY, 18, cx, cy - 18 + floatY, 130);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      halo.addColorStop(0.55, 'rgba(168, 85, 247, 0.18)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy - 18 + floatY, 130, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting background rune ring
      ctx.save();
      ctx.translate(cx, cy - 16 + floatY);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, 92, t * 0.28, Math.PI * 2 + t * 0.28);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Floating mossy fantasy stone pedestal
      ctx.save();
      ctx.translate(cx, cy + 56 + floatY * 0.7);
      // Stone underside taper
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-78, 0);
      ctx.quadraticCurveTo(-52, 46, 0, 56);
      ctx.quadraticCurveTo(52, 46, 78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Mossy emerald top rim
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(0, 0, 82, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright grass highlight
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.ellipse(0, -3, 66, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Contact shadow beneath hero
      ctx.fillStyle = 'rgba(20, 16, 40, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 32, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Hero figure (matching stylized cobalt/teal/gold cartoon knight in engine.ts!)
      ctx.save();
      ctx.translate(cx, cy + 12 + floatY);

      // Flowing teal & gold cape
      ctx.fillStyle = '#14b8a6';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, -16);
      ctx.quadraticCurveTo(-56, -4 + capeWave, -64, 34 + capeWave * 0.8);
      ctx.lineTo(-22, 42 + capeWave * 0.4);
      ctx.quadraticCurveTo(18, 44, 24, 26);
      ctx.lineTo(14, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gold cape stripe
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-54, 28 + capeWave * 0.72);
      ctx.quadraticCurveTo(-24, 34 + capeWave * 0.45, 16, 26);
      ctx.stroke();

      // Boots
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(-24, 28, 18, 18, 7);
      ctx.roundRect(6, 28, 18, 18, 7);
      ctx.fill();
      ctx.stroke();

      // Armored cobalt torso
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.roundRect(-24, -14 - breathe * 0.5, 48, 44, 14);
      ctx.fill();
      ctx.stroke();

      // Gold chest crest diamond
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -4 - breathe * 0.5);
      ctx.lineTo(9, 7 - breathe * 0.5);
      ctx.lineTo(0, 18 - breathe * 0.5);
      ctx.lineTo(-9, 7 - breathe * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky cobalt & gold pauldrons
      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(-28, -4 - breathe * 0.6, 14, 11, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(28, -4 - breathe * 0.6, 14, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Oversized glowing purple crystal greatsword held upright diagonally
      ctx.save();
      ctx.translate(34, 8 - breathe * 0.5);
      ctx.rotate(0.42 + Math.sin(t * 2.2) * 0.04);
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(-8, -14);
      ctx.lineTo(-6, -78);
      ctx.lineTo(0, -96);
      ctx.lineTo(6, -78);
      ctx.lineTo(8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath();
      ctx.moveTo(-3, -20);
      ctx.lineTo(0, -82);
      ctx.lineTo(2, -20);
      ctx.closePath();
      ctx.fill();

      // Gold crossguard
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Rounded heroic cartoon helmet
      const hy = -34 - breathe;
      ctx.fillStyle = '#3b82f6';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, hy, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White helm sheen
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.ellipse(-10, hy - 12, 8, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Dark visor slot & bright cyan glowing cartoon eyes
      ctx.fillStyle = '#1b142c';
      ctx.beginPath();
      ctx.roundRect(-18, hy - 7, 36, 18, 8);
      ctx.fill();

      const blink = Math.sin(t * 0.9) > 0.97 ? 0.2 : 1;
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(-8, hy + 2, 5, 4.5 * blink, 0.1, 0, Math.PI * 2);
      ctx.ellipse(8, hy + 2, 5, 4.5 * blink, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Gold crest plume
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#1b142c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-6, hy - 26);
      ctx.quadraticCurveTo(0, hy - 48, 18, hy - 34);
      ctx.quadraticCurveTo(8, hy - 24, -6, hy - 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Floating glowing magical motes
      for (const m of motes) {
        const a = m.angle + t * m.speed;
        const mx = cx + Math.cos(a) * m.radius;
        const my = cy - 12 + m.height + Math.sin(a * 2) * 14 + floatY * 0.5;
        ctx.fillStyle = m.color;
        ctx.strokeStyle = '#1b142c';
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.65 + Math.sin(a * 3) * 0.3;
        ctx.beginPath();
        ctx.arc(mx, my, m.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={320}
      className={className}
      aria-label="Animated Rift Hunter hero standing on a floating rune island"
    />
  );
};
