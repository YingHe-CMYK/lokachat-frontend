import React, { useEffect, useRef } from 'react';

interface ParticleOrbProps {
  size?: number;
  speaking?: boolean;
  label?: string;
}

interface OrbParticle {
  lat: number;
  lon: number;
  speed: number;
  radiusJitter: number;
  size: number;
  alpha: number;
  slateTint: boolean;
}

export const ParticleOrb: React.FC<ParticleOrbProps> = ({
  size = 104,
  speaking = false,
  label = 'AI Voice Core',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const speakingRef = useRef(speaking);
  speakingRef.current = speaking;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    // Fibonacci sphere distribution for balanced graphite/silver-ink fluid particles on white
    const count = 96;
    const particles: OrbParticle[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const lat = Math.asin(Math.max(-1, Math.min(1, y)));
      const lon = goldenAngle * i;
      particles.push({
        lat,
        lon,
        speed: 0.35 + (i % 7) * 0.06,
        radiusJitter: ((i * 19) % 10) / 10,
        size: 0.9 + ((i * 13) % 10) * 0.11,
        alpha: 0.36 + ((i * 7) % 10) * 0.06,
        slateTint: i % 3 === 0,
      });
    }

    let rafId = 0;
    let energy = 0.2;
    const cx = size / 2;
    const cy = size / 2;
    const baseRadius = size * 0.34;

    const render = (now: number) => {
      const t = now * 0.001;
      const targetEnergy = speakingRef.current ? 1.0 : 0.24;
      energy += (targetEnergy - energy) * 0.07;

      ctx.clearRect(0, 0, size, size);

      // Subtle architectural ink/slate radial mist for porcelain-white backdrop
      const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, baseRadius * 1.48);
      coreGrad.addColorStop(0, `rgba(15, 17, 21, ${0.07 + energy * 0.07})`);
      coreGrad.addColorStop(0.55, `rgba(100, 116, 139, ${0.035 + energy * 0.04})`);
      coreGrad.addColorStop(1, 'rgba(100, 116, 139, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 1.48, 0, Math.PI * 2);
      ctx.fill();

      // Inner hairline calibration ring
      ctx.strokeStyle = `rgba(15, 17, 21, ${0.11 + energy * 0.12})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * (0.98 + Math.sin(t * 2.4) * 0.03 * energy), 0, Math.PI * 2);
      ctx.stroke();

      // Project 3D ink & slate fluid particles back-to-front
      const projected: Array<{ x: number; y: number; z: number; r: number; a: number; slateTint: boolean }> = [];
      for (const p of particles) {
        const wave =
          Math.sin(t * (1.8 + p.speed) + p.lon * 2.2) * (1.8 + energy * 4.4) +
          Math.cos(t * 2.6 + p.lat * 3.1) * (1.1 + energy * 2.8);
        const rad = baseRadius + wave * (0.45 + p.radiusJitter * 0.55);
        const rotLon = p.lon + t * (0.42 + energy * 0.55);
        const rotLat = p.lat + Math.sin(t * 0.7 + p.lon) * 0.08;

        const cosLat = Math.cos(rotLat);
        const x3 = rad * cosLat * Math.cos(rotLon);
        const y3 = rad * Math.sin(rotLat);
        const z3 = rad * cosLat * Math.sin(rotLon);

        const depth = (z3 + baseRadius * 1.4) / (baseRadius * 2.8);
        projected.push({
          x: cx + x3,
          y: cy + y3,
          z: z3,
          r: p.size * (0.68 + depth * 0.72),
          a: Math.min(0.92, p.alpha * (0.34 + depth * 0.92) * (0.85 + energy * 0.3)),
          slateTint: p.slateTint || depth < 0.42,
        });
      }

      projected.sort((a, b) => a.z - b.z);

      for (const pt of projected) {
        ctx.fillStyle = pt.slateTint
          ? `rgba(100, 116, 139, ${(pt.a * 0.85).toFixed(3)})`
          : `rgba(15, 17, 21, ${pt.a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <div
      className={`tv-orb-shell ${speaking ? 'is-speaking' : ''}`}
      style={{ width: size + 42, height: size + 42 }}
      aria-label={label}
    >
      <div className="tv-orb-ring tv-orb-ring-outer" />
      <div className="tv-orb-ring tv-orb-ring-inner" />
      <canvas
        ref={canvasRef}
        className="tv-orb-canvas"
        style={{ width: size, height: size }}
      />
    </div>
  );
};
