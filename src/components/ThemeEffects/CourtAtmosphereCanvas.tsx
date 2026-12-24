import React, { useEffect, useRef } from 'react';
import { useSueChef } from '../../context/SueChefContext';

interface Particle {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
  maxOpacity: number;
  pulseSpeed: number;
  pulseAngle: number;
  isGoldStar?: boolean;
}

export const CourtAtmosphereCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { theme } = useSueChef();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const getParticleColor = () => {
      switch (theme) {
        case 'emerald-chancery':
          return 'rgba(52, 211, 153, ';
        case 'cyber-tribunal':
          return 'rgba(16, 185, 129, ';
        case 'parchment-ink':
          return 'rgba(180, 130, 60, ';
        case 'legal-slate':
          return 'rgba(56, 189, 248, ';
        case 'chambers-onyx':
        default:
          return 'rgba(212, 175, 55, ';
      }
    };

    const isWinter = theme === 'winter-pine';
    const particleCount = isWinter ? 42 : 36;
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: isWinter ? Math.random() * 2.4 + 1.0 : Math.random() * 2.2 + 0.8,
        speedY: isWinter ? Math.random() * 0.48 + 0.22 : -(Math.random() * 0.35 + 0.1),
        speedX: (Math.random() - 0.5) * 0.2,
        opacity: isWinter ? Math.random() * 0.45 + 0.22 : Math.random() * 0.4 + 0.1,
        maxOpacity: isWinter ? Math.random() * 0.35 + 0.48 : Math.random() * 0.45 + 0.25,
        pulseSpeed: Math.random() * 0.02 + 0.008,
        pulseAngle: Math.random() * Math.PI * 2,
        isGoldStar: isWinter && i % 5 === 0,
      });
    }

    let isVisible = !document.hidden;
    const handleVisibility = () => {
      const nowVisible = !document.hidden;
      if (nowVisible && !isVisible) {
        isVisible = true;
        animationFrameId = requestAnimationFrame(render);
      } else {
        isVisible = nowVisible;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const render = () => {
      if (!isVisible) return;

      ctx.clearRect(0, 0, width, height);
      const colorPrefix = getParticleColor();

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y += p.speedY;
        p.x += p.speedX + (isWinter ? Math.sin(p.pulseAngle) * 0.35 : 0);
        p.pulseAngle += p.pulseSpeed;
        const currentOpacity = p.opacity + Math.sin(p.pulseAngle) * 0.15;
        const finalOpacity = Math.max(0.05, Math.min(p.maxOpacity, currentOpacity));

        if (isWinter) {
          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }
        } else if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        if (isWinter && p.isGoldStar) {
          const r = Math.max(1.8, p.size * 1.35);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.pulseAngle * 0.35);
          ctx.fillStyle = `rgba(240, 201, 115, ${finalOpacity})`;
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2;
            ctx.lineTo(Math.cos(ang) * r * 1.65, Math.sin(ang) * r * 1.65);
            ctx.lineTo(Math.cos(ang + Math.PI / 4) * r * 0.42, Math.sin(ang + Math.PI / 4) * r * 0.42);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (isWinter) {
          ctx.fillStyle = `rgba(248, 250, 252, ${finalOpacity})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(209, 250, 229, ${finalOpacity * 0.3})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `${colorPrefix}${finalOpacity})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();

          if (p.size > 1.8) {
            ctx.fillStyle = `${colorPrefix}${finalOpacity * 0.3})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-45 select-none"
    />
  );
};
