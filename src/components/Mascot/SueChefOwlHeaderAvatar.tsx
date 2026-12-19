import React, { useEffect, useRef, useState } from 'react';
import { useSueChef } from '../../context/SueChefContext';
import { owlEngine } from '../../services/mascotOwlEngine';

export const SueChefOwlHeaderAvatar: React.FC = () => {
  const { mascotMode, activeWorkstation, activeCase } = useSueChef();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tipTimerRef = useRef<number | null>(null);
  const [tipText, setTipText] = useState<string | null>(null);

  useEffect(() => {
    if (mascotMode !== 'docked') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    owlEngine.attachHeaderCanvas(canvas);
    return () => {
      owlEngine.detachHeaderCanvas(canvas);
    };
  }, [mascotMode]);

  useEffect(() => {
    return () => {
      if (tipTimerRef.current !== null) {
        window.clearTimeout(tipTimerRef.current);
      }
    };
  }, []);

  if (mascotMode !== 'docked') return null;

  const getDockedTip = (): string => {
    const title = activeCase.title || 'Active Matter';
    if (activeWorkstation === 'evidence-locker') {
      return `Judge Hoot: ${activeCase.evidenceList.length} exhibit(s) logged in ${title}.`;
    }
    if (activeWorkstation === 'pleading-builder') {
      return 'Judge Hoot: Keep numbered facts crisp and chronological.';
    }
    if (activeWorkstation === 'trial-prep') {
      return 'Judge Hoot: Cite your Exhibit letter before arguing facts.';
    }
    if (activeWorkstation === 'settlement-matrix') {
      return 'Judge Hoot: Rule 408 protects good-faith settlement talks.';
    }
    if (activeWorkstation === 'sol-watcher') {
      return 'Judge Hoot: Watch your statutory filing deadline closely.';
    }
    return `Judge Hoot: Docket ready for ${title} • Tap Settings to free-roam.`;
  };

  const handleTap = () => {
    owlEngine.triggerDockedTap();
    setTipText(getDockedTip());
    if (tipTimerRef.current !== null) {
      window.clearTimeout(tipTimerRef.current);
    }
    tipTimerRef.current = window.setTimeout(() => {
      setTipText(null);
      tipTimerRef.current = null;
    }, 3200);
  };

  return (
    <div className="relative shrink-0">
      <button
        id="suechef-owl-header-btn"
        type="button"
        onClick={handleTap}
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[var(--accent-gold)] bg-[var(--bg-card)] flex items-center justify-center shrink-0 overflow-hidden shadow-sm hover:scale-105 active:scale-95 transition-transform"
        title="Judge Hoot — Tap for case tip"
        aria-label="Judge Hoot header companion"
      >
        <canvas
          id="canvas-suechef-owl-header"
          ref={canvasRef}
          width={36}
          height={36}
          className="w-full h-full block"
        />
      </button>

      {tipText && (
        <div
          role="status"
          className="absolute right-0 top-11 z-50 w-56 px-3 py-2 text-[11px] font-semibold leading-snug rounded-lg bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--accent-gold)] shadow-2xl pointer-events-none"
        >
          {tipText}
        </div>
      )}
    </div>
  );
};
