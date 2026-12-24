/**
 * SueChef — Autonomous Seamless 3D Judicial Chef Owl Mascot ("Judge Hoot")
 *
 * High-detail procedural canvas companion modeled faithfully on the 6-view turnaround sheet:
 * - Midnight-navy / royal slate-blue scalloped feathers delicately tipped in antique gold.
 * - Puffy white pleated chef toque with crisp gold Scales of Justice emblem (plus Dec 1–31 holly sprig).
 * - Swept ear tufts, round gold-wire spectacles with glass glints & temple arms, expressive
 *   golden-amber eyes with charming left-eye wink & cursor gaze tracking, hooked golden beak.
 * - Tailored double-breasted navy chef coat with 6 brass buttons & lapel gavel pin.
 * - Strictly 2 feathered wings (right holding golden Gavel-Whisk, left holding wooden "Case Brief"
 *   clipboard with green checkmarks & colored index tabs), gold-edged 5-feather fan tail, and
 *   strictly 2 chunky 3-toed golden owl talons.
 * - Expressive 3D locomotion: C1 90° corner turns, 3D yaw turnarounds, continuous wing-flap glides
 *   (flutter_to_page / flutter_to_edge / page_flutter), stride-locked edge patrol, top-down page
 *   crawl, soft keep-out steering around Scales/Book stages, gavel-whisk strike celebrations,
 *   drag with hovering wing beats, cozy loaf sleep with upright z Z, auto-dodge for z-50 modals &
 *   soft keyboard, contextual SueChef legal speech bubbles, and 36×36 Header docked portrait loop.
 */

import { MascotMode, MascotRoamArea, ThemeId, WorkstationId } from '../types';
import { sound } from './soundEngine';
import { isHolidaySeason } from './holidaySeason';

export interface OwlContextSnapshot {
  theme: ThemeId;
  workstation: WorkstationId;
  caseTitle: string;
  jurisdiction: string;
  evidenceCount: number;
  preponderancePct: number;
  totalDamages: number;
  currencySymbol: string;
  meritScore: number;
  isAnyModalOpen: boolean;
}

export interface OwlEventDetail {
  type: 'evidence_added' | 'case_exported' | 'preponderance_met' | 'custom';
  exhibitTag?: string;
  percent?: number;
  message?: string;
}

type OwlState =
  | 'perch'
  | 'patrol'
  | 'corner_turn'
  | 'yaw_turn'
  | 'flutter_to_page'
  | 'flutter_to_edge'
  | 'page_crawl'
  | 'page_flutter'
  | 'page_perch'
  | 'celebrate'
  | 'drag'
  | 'settle_edge'
  | 'settle_page'
  | 'sleep';

type RimEdge = 'bottom' | 'right' | 'top' | 'left';

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface ZGlyph {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  char: string;
}

interface OwlPalette {
  featherDark: string;
  featherMid: string;
  featherLight: string;
  featherTip: string;
  discFill: string;
  discInner: string;
  coatDark: string;
  coatMid: string;
  coatLight: string;
  coatSeam: string;
  goldDark: string;
  goldMain: string;
  goldBright: string;
  toqueTop: string;
  toqueMid: string;
  toqueShade: string;
  toqueStroke: string;
  eyeIrisOuter: string;
  eyeIrisInner: string;
  eyePupil: string;
  beakTop: string;
  beakBottom: string;
  talonLight: string;
  talonDark: string;
  checkColor: string;
  sparkleA: string;
  sparkleB: string;
  shadowColor: string;
  bubbleBg: string;
  bubbleBorder: string;
  bubbleText: string;
  isWinterTheme?: boolean;
}

const CANVAS_SIZE = 112;
const HALF_CANVAS = CANVAS_SIZE / 2;
const EDGE_INSET = 24.5;
const CORNER_RADIUS = 30;
const SLEEP_IDLE_MS = 18000;
const STORAGE_MODE_KEY = 'suechef_mascot_mode';
const STORAGE_ROAM_AREA_KEY = 'suechef_mascot_roam_area';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp(t, 0, 1);
  return 1 - x * x * x;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(from: number, to: number, t: number): number {
  return normalizeAngle(from + normalizeAngle(to - from) * t);
}

function getEdgeAngle(edge: RimEdge): number {
  if (edge === 'right') return -Math.PI / 2;
  if (edge === 'top') return Math.PI;
  if (edge === 'left') return Math.PI / 2;
  return 0;
}

function getEdgeHeading(edge: RimEdge, dir: number): number {
  const ea = getEdgeAngle(edge);
  return dir >= 0 ? ea : normalizeAngle(ea + Math.PI);
}

function getNextEdgeForCorner(edge: RimEdge, dir: number): RimEdge {
  if (dir >= 0) {
    if (edge === 'bottom') return 'right';
    if (edge === 'right') return 'top';
    if (edge === 'top') return 'left';
    return 'bottom';
  }
  if (edge === 'bottom') return 'left';
  if (edge === 'left') return 'top';
  if (edge === 'top') return 'right';
  return 'bottom';
}

function getPalette(theme: ThemeId): OwlPalette {
  switch (theme) {
    case 'winter-pine':
      return {
        featherDark: '#122926',
        featherMid: '#1F443E',
        featherLight: '#3C6E64',
        featherTip: '#F0C973',
        discFill: '#537E75',
        discInner: '#78A69B',
        coatDark: '#0D211A',
        coatMid: '#16362B',
        coatLight: '#214E3E',
        coatSeam: '#071410',
        goldDark: '#8A6414',
        goldMain: '#F0C973',
        goldBright: '#FFF3C4',
        toqueTop: '#FFFFFF',
        toqueMid: '#F1F5F3',
        toqueShade: '#C8D4CE',
        toqueStroke: '#96A8A0',
        eyeIrisOuter: '#B45309',
        eyeIrisInner: '#FBBF24',
        eyePupil: '#06140F',
        beakTop: '#F0C973',
        beakBottom: '#9A6E14',
        talonLight: '#E5B63C',
        talonDark: '#8A6414',
        checkColor: '#34D399',
        sparkleA: '#FFF3C4',
        sparkleB: '#F0C973',
        shadowColor: 'rgba(2, 14, 10, 0.52)',
        bubbleBg: 'rgba(10, 28, 21, 0.96)',
        bubbleBorder: '#F0C973',
        bubbleText: '#FAF6EC',
        isWinterTheme: true,
      };
    case 'parchment-ink':
      return {
        featherDark: '#162947',
        featherMid: '#24416b',
        featherLight: '#3f6294',
        featherTip: '#c48f1f',
        discFill: '#6d8cb3',
        discInner: '#8ba8ca',
        coatDark: '#14243e',
        coatMid: '#1f375c',
        coatLight: '#2e4e7d',
        coatSeam: '#0f1c30',
        goldDark: '#7c5308',
        goldMain: '#b8861e',
        goldBright: '#e5b84b',
        toqueTop: '#ffffff',
        toqueMid: '#f3efe6',
        toqueShade: '#cfc7b6',
        toqueStroke: '#a99e8b',
        eyeIrisOuter: '#b45309',
        eyeIrisInner: '#f59e0b',
        eyePupil: '#0f172a',
        beakTop: '#d99a1e',
        beakBottom: '#9a6408',
        talonLight: '#dca232',
        talonDark: '#8c5a0e',
        checkColor: '#059669',
        sparkleA: '#b8861e',
        sparkleB: '#f59e0b',
        shadowColor: 'rgba(28, 25, 23, 0.28)',
        bubbleBg: 'rgba(250, 247, 242, 0.97)',
        bubbleBorder: '#854d0e',
        bubbleText: '#1c1917',
      };
    case 'legal-slate':
      return {
        featherDark: '#162a4a',
        featherMid: '#284a7a',
        featherLight: '#4e78ad',
        featherTip: '#d9b552',
        discFill: '#6b91be',
        discInner: '#91b3d8',
        coatDark: '#12223b',
        coatMid: '#1e365c',
        coatLight: '#2e5185',
        coatSeam: '#0b1629',
        goldDark: '#8b6819',
        goldMain: '#d4af37',
        goldBright: '#f6df8c',
        toqueTop: '#ffffff',
        toqueMid: '#edf2f7',
        toqueShade: '#cbd5e1',
        toqueStroke: '#94a3b8',
        eyeIrisOuter: '#b45309',
        eyeIrisInner: '#fbbf24',
        eyePupil: '#0c1524',
        beakTop: '#eab308',
        beakBottom: '#a16207',
        talonLight: '#eab64a',
        talonDark: '#9a6b15',
        checkColor: '#38bdf8',
        sparkleA: '#38bdf8',
        sparkleB: '#f5d06b',
        shadowColor: 'rgba(2, 6, 23, 0.48)',
        bubbleBg: 'rgba(15, 23, 42, 0.96)',
        bubbleBorder: '#38bdf8',
        bubbleText: '#f8fafc',
      };
    case 'emerald-chancery':
      return {
        featherDark: '#132842',
        featherMid: '#234469',
        featherLight: '#446d99',
        featherTip: '#e0b748',
        discFill: '#5d84ab',
        discInner: '#81a5c7',
        coatDark: '#102138',
        coatMid: '#1b3556',
        coatLight: '#284c78',
        coatSeam: '#091524',
        goldDark: '#8c660e',
        goldMain: '#e5b832',
        goldBright: '#fde073',
        toqueTop: '#ffffff',
        toqueMid: '#f0f5f2',
        toqueShade: '#cbd5d0',
        toqueStroke: '#94a89e',
        eyeIrisOuter: '#c2690a',
        eyeIrisInner: '#fbbf24',
        eyePupil: '#061a12',
        beakTop: '#f0b92e',
        beakBottom: '#a66b0a',
        talonLight: '#eab43d',
        talonDark: '#94620d',
        checkColor: '#34d399',
        sparkleA: '#fde047',
        sparkleB: '#34d399',
        shadowColor: 'rgba(2, 16, 10, 0.5)',
        bubbleBg: 'rgba(9, 38, 28, 0.96)',
        bubbleBorder: '#fbbf24',
        bubbleText: '#ecfdf5',
      };
    case 'cyber-tribunal':
      return {
        featherDark: '#16263d',
        featherMid: '#274063',
        featherLight: '#496b96',
        featherTip: '#d9b44a',
        discFill: '#5c7ea6',
        discInner: '#7da1c9',
        coatDark: '#121f33',
        coatMid: '#1c304d',
        coatLight: '#2a466e',
        coatSeam: '#09111d',
        goldDark: '#856414',
        goldMain: '#d4af37',
        goldBright: '#f5dc78',
        toqueTop: '#f8fafc',
        toqueMid: '#e6edf3',
        toqueShade: '#c2ccd6',
        toqueStroke: '#8d9aab',
        eyeIrisOuter: '#b45309',
        eyeIrisInner: '#fbbf24',
        eyePupil: '#05080d',
        beakTop: '#eab308',
        beakBottom: '#9a6507',
        talonLight: '#e5b03f',
        talonDark: '#8a5d10',
        checkColor: '#10b981',
        sparkleA: '#34d399',
        sparkleB: '#f5d06b',
        shadowColor: 'rgba(0, 0, 0, 0.56)',
        bubbleBg: 'rgba(13, 14, 17, 0.96)',
        bubbleBorder: '#10b981',
        bubbleText: '#e2e8f0',
      };
    case 'chambers-onyx':
    default:
      return {
        featherDark: '#172b4d',
        featherMid: '#2b4a78',
        featherLight: '#4f74a3',
        featherTip: '#dfb64c',
        discFill: '#6488b3',
        discInner: '#8ab0d6',
        coatDark: '#13233e',
        coatMid: '#1e365c',
        coatLight: '#2d4e80',
        coatSeam: '#0d182b',
        goldDark: '#8a6414',
        goldMain: '#d4af37',
        goldBright: '#f8df86',
        toqueTop: '#ffffff',
        toqueMid: '#eff2f7',
        toqueShade: '#c8d0de',
        toqueStroke: '#9aa4b8',
        eyeIrisOuter: '#b45309',
        eyeIrisInner: '#f5b027',
        eyePupil: '#0b101b',
        beakTop: '#e8aa24',
        beakBottom: '#9a6209',
        talonLight: '#e5ac39',
        talonDark: '#8f5e0c',
        checkColor: '#22c55e',
        sparkleA: '#f8df86',
        sparkleB: '#d4af37',
        shadowColor: 'rgba(0, 0, 0, 0.46)',
        bubbleBg: 'rgba(16, 19, 26, 0.96)',
        bubbleBorder: '#d4af37',
        bubbleText: '#f3f4f6',
      };
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}

/** Tiny gold Scales of Justice emblem painted cleanly on the chef toque headband */
function drawTinyScales(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = p.goldMain;
  ctx.fillStyle = p.goldDark;
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Pillar & base
  ctx.beginPath();
  ctx.moveTo(0, -4.2);
  ctx.lineTo(0, 3.6);
  ctx.moveTo(-2.6, 3.6);
  ctx.lineTo(2.6, 3.6);
  // Beam
  ctx.moveTo(-4.8, -2.5);
  ctx.lineTo(4.8, -2.5);
  ctx.stroke();

  // Left pan
  ctx.beginPath();
  ctx.moveTo(-4.8, -2.5);
  ctx.lineTo(-6.1, 0.8);
  ctx.moveTo(-4.8, -2.5);
  ctx.lineTo(-3.5, 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-4.8, 0.8, 1.45, 0, Math.PI, false);
  ctx.fillStyle = p.goldMain;
  ctx.fill();

  // Right pan
  ctx.beginPath();
  ctx.moveTo(4.8, -2.5);
  ctx.lineTo(3.5, 0.8);
  ctx.moveTo(4.8, -2.5);
  ctx.lineTo(6.1, 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(4.8, 0.8, 1.45, 0, Math.PI, false);
  ctx.fillStyle = p.goldMain;
  ctx.fill();

  // Center finial
  ctx.fillStyle = p.goldBright;
  ctx.beginPath();
  ctx.arc(0, -4.4, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Optional Dec 1–31 festive holly sprig tucked onto the chef toque band */
function drawHolidayHolly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Two glossy dark-green leaves
  const drawLeaf = (rot: number) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.fillStyle = '#15803d';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3.5, -2.4, 6.8, -0.3);
    ctx.quadraticCurveTo(3.4, 2.2, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(-0.55);
  drawLeaf(0.45);

  // Twin crimson berries with highlight
  const berries = [
    { bx: -0.9, by: 0.7 },
    { bx: 1.2, by: 0.8 },
    { bx: 0.1, by: -0.9 },
  ];
  for (const b of berries) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(b.bx, b.by, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(b.bx - 0.35, b.by - 0.38, 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Single scalloped navy-blue feather with warm antique-gold rim tip */
function drawFeatherScale(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  const g = ctx.createRadialGradient(0, -ry * 0.2, 0.5, 0, 0, Math.max(rx, ry) * 1.15);
  g.addColorStop(0, p.featherLight);
  g.addColorStop(0.55, p.featherMid);
  g.addColorStop(1, p.featherDark);

  ctx.beginPath();
  ctx.moveTo(-rx, -ry * 0.35);
  ctx.quadraticCurveTo(-rx * 0.9, ry * 0.92, 0, ry);
  ctx.quadraticCurveTo(rx * 0.9, ry * 0.92, rx, -ry * 0.35);
  ctx.quadraticCurveTo(0, -ry * 0.7, -rx, -ry * 0.35);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();

  // Delicate luminous gold crescent rim tip
  ctx.beginPath();
  ctx.moveTo(-rx * 0.86, ry * 0.2);
  ctx.quadraticCurveTo(-rx * 0.55, ry * 0.96, 0, ry);
  ctx.quadraticCurveTo(rx * 0.55, ry * 0.96, rx * 0.86, ry * 0.2);
  ctx.strokeStyle = p.featherTip;
  ctx.lineWidth = 0.85;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Faint central rachis highlight
  ctx.beginPath();
  ctx.moveTo(0, -ry * 0.25);
  ctx.lineTo(0, ry * 0.65);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 0.45;
  ctx.stroke();

  ctx.restore();
}

/** Strictly 1 chunky 3-toed golden owl talon (draw twice for exactly 2 feet) */
function drawTalonFoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  p: OwlPalette,
  tuckAmount = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * (1 - tuckAmount * 0.22));

  // Subtle ankle cuff
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(0, -2.5, 4.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const toes = [
    { dx: -3.2, dy: 0.7, rx: 1.95, ry: 2.8, rot: 0.34 },
    { dx: 0, dy: 1.2, rx: 2.1, ry: 3.1, rot: 0 },
    { dx: 3.2, dy: 0.7, rx: 1.95, ry: 2.8, rot: -0.34 },
  ];

  for (const t of toes) {
    ctx.save();
    ctx.translate(t.dx, t.dy);
    ctx.rotate(t.rot);
    const tg = ctx.createLinearGradient(-t.rx, -t.ry, t.rx, t.ry);
    tg.addColorStop(0, p.goldBright);
    tg.addColorStop(0.55, p.talonLight);
    tg.addColorStop(1, p.talonDark);
    ctx.fillStyle = tg;
    ctx.strokeStyle = p.goldDark;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, t.rx, t.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Small curved dark bronze claw tip
    ctx.fillStyle = '#3b2406';
    ctx.beginPath();
    ctx.moveTo(-0.85, t.ry * 0.7);
    ctx.quadraticCurveTo(0, t.ry * 1.48, 0.85, t.ry * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Iconic Golden Gavel-Whisk prop held by right wing */
function drawGavelWhisk(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  scale: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Turned brass handle
  const hg = ctx.createLinearGradient(-1.8, 0, 1.8, 0);
  hg.addColorStop(0, p.goldDark);
  hg.addColorStop(0.42, p.goldBright);
  hg.addColorStop(1, p.goldDark);
  ctx.fillStyle = hg;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.55;
  drawRoundRect(ctx, -1.65, -2, 3.3, 12.5, 1.2);
  ctx.fill();
  ctx.stroke();

  // Handle pommel ring
  ctx.fillStyle = p.goldBright;
  ctx.beginPath();
  ctx.ellipse(0, 10.6, 2.3, 1.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Balloon whisk collar
  ctx.fillStyle = p.goldMain;
  ctx.fillRect(-2.4, -3.6, 4.8, 2.1);

  // Wire whisk loops fanning upward to the gavel head
  ctx.strokeStyle = p.goldBright;
  ctx.lineWidth = 0.9;
  const loops = [-5.2, -2.8, 0, 2.8, 5.2];
  for (const lx of loops) {
    ctx.beginPath();
    ctx.moveTo(0, -3.4);
    ctx.bezierCurveTo(lx * 1.15, -7.8, lx * 1.2, -13.6, lx * 0.52, -17.4);
    ctx.stroke();
  }
  // Darker gold rim on outer whisk wires for 3D depth
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(0, -3.4);
  ctx.bezierCurveTo(-6.2, -7.8, -6.4, -13.6, -2.7, -17.4);
  ctx.moveTo(0, -3.4);
  ctx.bezierCurveTo(6.2, -7.8, 6.4, -13.6, 2.7, -17.4);
  ctx.stroke();

  // Crosswise cylindrical brass judge's gavel head at crown
  const headG = ctx.createLinearGradient(0, -23.5, 0, -15.5);
  headG.addColorStop(0, p.goldDark);
  headG.addColorStop(0.32, p.goldBright);
  headG.addColorStop(0.7, p.goldMain);
  headG.addColorStop(1, p.goldDark);
  ctx.fillStyle = headG;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.65;
  drawRoundRect(ctx, -7.6, -22.2, 15.2, 6.2, 2.0);
  ctx.fill();
  ctx.stroke();

  // End cap bands on gavel head
  ctx.fillStyle = p.goldBright;
  ctx.fillRect(-5.8, -22.4, 1.3, 6.6);
  ctx.fillRect(4.5, -22.4, 1.3, 6.6);
  ctx.fillStyle = p.goldDark;
  ctx.beginPath();
  ctx.ellipse(-7.5, -19.1, 1.15, 3.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(7.5, -19.1, 1.15, 3.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Wooden "Case Brief" clipboard with brass clip, green checkmarks & colored index tabs */
function drawCaseBrief(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  scale: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  // Subtle shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  drawRoundRect(ctx, -7.8, -9.8, 16.4, 21.8, 2.1);
  ctx.fill();

  // Colored index tabs peeking off right edge
  const tabs = [
    { ty: -6.2, color: '#38bdf8' },
    { ty: -0.6, color: '#eab308' },
    { ty: 5.0, color: '#ef4444' },
  ];
  for (const tab of tabs) {
    ctx.fillStyle = tab.color;
    drawRoundRect(ctx, 6.4, tab.ty, 3.2, 4.4, 0.9);
    ctx.fill();
  }

  // Warm walnut wood board
  const wg = ctx.createLinearGradient(-8, -11, 8, 11);
  wg.addColorStop(0, '#9a5f32');
  wg.addColorStop(0.5, '#784420');
  wg.addColorStop(1, '#522c14');
  ctx.fillStyle = wg;
  ctx.strokeStyle = '#3b1e0c';
  ctx.lineWidth = 0.7;
  drawRoundRect(ctx, -8.3, -10.8, 16.2, 21.8, 2.0);
  ctx.fill();
  ctx.stroke();

  // Crisp white Case Brief page
  ctx.fillStyle = '#fcfaf2';
  ctx.strokeStyle = '#d6d0c0';
  ctx.lineWidth = 0.5;
  drawRoundRect(ctx, -6.5, -8.2, 12.6, 17.5, 0.8);
  ctx.fill();
  ctx.stroke();

  // Tiny brass spring clip at top
  const cg = ctx.createLinearGradient(-4, -12, 4, -8);
  cg.addColorStop(0, p.goldDark);
  cg.addColorStop(0.5, p.goldBright);
  cg.addColorStop(1, p.goldDark);
  ctx.fillStyle = cg;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.5;
  drawRoundRect(ctx, -3.5, -11.5, 6.6, 3.8, 1.0);
  ctx.fill();
  ctx.stroke();

  // Header "Case Brief" miniature bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-4.8, -6.0, 9.2, 1.6);

  // 3 checklist rows with green checkmarks
  for (let i = 0; i < 3; i++) {
    const ry = -2.2 + i * 4.0;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.6;
    ctx.strokeRect(-4.8, ry - 1.1, 2.3, 2.3);

    // Checkmark inside first 2 rows (or all 3)
    ctx.strokeStyle = i < 2 ? p.checkColor : '#64748b';
    ctx.lineWidth = 0.95;
    if (i < 2) {
      ctx.beginPath();
      ctx.moveTo(-4.4, ry);
      ctx.lineTo(-3.7, ry + 0.8);
      ctx.lineTo(-2.3, ry - 0.9);
      ctx.stroke();
    }

    // Text rule lines
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-1.3, ry - 0.5, 5.9, 1.05);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-1.3, ry + 1.0, 4.3, 0.7);
  }

  ctx.restore();
}

/** Puffy pleated cream-white chef toque with structured headband & gold Scales emblem */
function drawChefToque(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  tilt: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  // Subtle shadow directly underneath headband
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 6.2, 13.8, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Billowing pleated puff crown lobes
  const puffG = ctx.createLinearGradient(-16, -24, 16, 2);
  puffG.addColorStop(0, p.toqueTop);
  puffG.addColorStop(0.55, p.toqueMid);
  puffG.addColorStop(1, p.toqueShade);

  ctx.fillStyle = puffG;
  ctx.strokeStyle = p.toqueStroke;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-12.5, -2.2);
  ctx.bezierCurveTo(-22.5, -6.2, -21.5, -18.5, -10.5, -18.2);
  ctx.bezierCurveTo(-7.2, -25.2, 6.2, -25.6, 10.6, -18.4);
  ctx.bezierCurveTo(21.5, -18.8, 22.8, -6.4, 12.5, -2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft vertical pleat crease highlights & shadows
  ctx.strokeStyle = p.toqueShade;
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  const pleats = [
    [-7.5, -2.8, -10.2, -13.5],
    [-2.4, -2.6, -3.4, -15.8],
    [3.0, -2.6, 4.1, -15.6],
    [8.0, -2.8, 10.4, -13.0],
  ];
  for (const [x1, y1, x2, y2] of pleats) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 1.2, x2, y2);
    ctx.stroke();
  }

  // Soft bright highlight on top-left crown
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.beginPath();
  ctx.ellipse(-5.2, -15.8, 6.2, 3.0, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Structured cream-white headband
  const bandG = ctx.createLinearGradient(-13, 0, 13, 0);
  bandG.addColorStop(0, p.toqueShade);
  bandG.addColorStop(0.28, p.toqueTop);
  bandG.addColorStop(0.72, p.toqueMid);
  bandG.addColorStop(1, p.toqueShade);
  ctx.fillStyle = bandG;
  ctx.strokeStyle = p.toqueStroke;
  ctx.lineWidth = 0.8;
  drawRoundRect(ctx, -12.8, -4.6, 25.6, 10.6, 2.8);
  ctx.fill();
  ctx.stroke();

  // Tiny gold piping seam along band bottom
  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-11.8, 5.1);
  ctx.lineTo(11.8, 5.1);
  ctx.stroke();

  // Iconic gold Scales of Justice emblem centered on band
  drawTinyScales(ctx, 0, 0.7, 0.92, p);

  // Subtle festive holly accent Dec 1–31 (+ crimson Santa ribbon & snow pom-pom in Winter Pine & Gold!)
  if (isHolidaySeason()) {
    if (p.isWinterTheme) {
      ctx.save();
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(-11.5, -18.2);
      ctx.quadraticCurveTo(4.0, -29.0, 17.8, -16.8);
      ctx.quadraticCurveTo(9.2, -16.2, 6.2, -14.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(18.4, -16.0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawHolidayHolly(ctx, 10.2, -3.5, 0.85);
  }

  ctx.restore();
}

/** Fan tail of 5 overlapping scalloped navy+gold feathers */
function drawFanTail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spread: number,
  bend: number,
  scale: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const angles = [-0.52, -0.26, 0, 0.26, 0.52];
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i] * spread + bend;
    ctx.save();
    ctx.rotate(a);
    drawFeatherScale(ctx, 0, 6.2, 3.8, 6.4, 0, p);
    ctx.restore();
  }
  ctx.restore();
}

/** Curved horned-owl ear tuft */
function drawEarTuft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  side: -1 | 1,
  tilt: number,
  p: OwlPalette
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(side, 1);
  ctx.rotate(tilt);

  const g = ctx.createLinearGradient(0, 0, 14, -10);
  g.addColorStop(0, p.featherDark);
  g.addColorStop(0.6, p.featherMid);
  g.addColorStop(1, p.featherLight);
  ctx.fillStyle = g;
  ctx.strokeStyle = p.featherTip;
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-2, 4);
  ctx.quadraticCurveTo(6, -1.2, 13.5, -7.8);
  ctx.quadraticCurveTo(8.5, 3.5, -1, 7.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * FRONT / 3-QUARTER VIEW — iconic turnaround portrait (FRONT & 3/4 VIEW panels)
 * Strictly 2 talons + 2 wings (right holds Gavel-Whisk, left holds Case Brief clipboard).
 */
interface FrontDrawParams {
  p: OwlPalette;
  time: number;
  breath: number;
  headTilt: number;
  toqueBob: number;
  lookX: number;
  lookY: number;
  rightBlink: number; // 0 = open, 1 = closed
  winkAmount: number; // 0 = open, 1 = winking smile
  sleepBlend: number;
  flightBlend: number;
  wingPhase: number;
  gavelStrike: number; // 0..1 strike arc
  briefPeek: number;   // 0..1 lifting Case Brief closer to inspect
  footStride: number;
  yawSkew: number;     // -1..1 gentle 3D turn offset
  showProps?: boolean;
  scale?: number;
}

function drawOwlFront3Quarter(ctx: CanvasRenderingContext2D, params: FrontDrawParams): void {
  const {
    p,
    breath,
    headTilt,
    toqueBob,
    lookX,
    lookY,
    rightBlink,
    winkAmount,
    sleepBlend,
    flightBlend,
    wingPhase,
    gavelStrike,
    briefPeek,
    footStride,
    yawSkew,
    showProps = true,
    scale = 1,
  } = params;

  ctx.save();
  ctx.scale(scale, scale);

  const bobY = breath * 1.1 + sleepBlend * 4.2 - flightBlend * 2.5;
  const wingFlap = Math.sin(wingPhase) * flightBlend;
  const bodySquashY = 1 + sleepBlend * -0.07 + breath * 0.015;
  const bodySquashX = 1 + sleepBlend * 0.06;

  // Fan tail tucked gently behind coat hem (flares during flight)
  drawFanTail(ctx, -yawSkew * 3, 18.5 + bobY, 0.85 + flightBlend * 0.45, yawSkew * 0.14, 0.82, p);

  // Strictly 2 chunky 3-toed golden talons planted cleanly at footBaseY = 24.5
  if (sleepBlend < 0.88) {
    const legAlpha = 1 - smoothstep(sleepBlend * 1.15);
    ctx.save();
    ctx.globalAlpha = legAlpha;
    const strideL = Math.sin(footStride) * 1.2 * (1 - flightBlend);
    const strideR = -strideL;
    drawTalonFoot(ctx, -8.5 + yawSkew * 2.2, 22.8 + strideL - flightBlend * 1.2, 1.02, p, flightBlend);
    drawTalonFoot(ctx, 8.5 + yawSkew * 2.2, 22.8 + strideR - flightBlend * 1.2, 1.02, p, flightBlend);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, bobY);
  ctx.scale(bodySquashX, bodySquashY);

  // Lower feathered belly peek beneath chef coat
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(0, 17.5, 16.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- Double-Breasted Midnight-Navy Chef Coat ---
  const coatG = ctx.createLinearGradient(-20, -2, 20, 20);
  coatG.addColorStop(0, p.coatLight);
  coatG.addColorStop(0.5, p.coatMid);
  coatG.addColorStop(1, p.coatDark);
  ctx.fillStyle = coatG;
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(-17.8, -0.5);
  ctx.quadraticCurveTo(-21.2, 11, -17.5, 19.8);
  ctx.quadraticCurveTo(0, 23.2, 17.5, 19.8);
  ctx.quadraticCurveTo(21.2, 11, 17.8, -0.5);
  ctx.quadraticCurveTo(0, 3.8, -17.8, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stand-up Mandarin collar rim
  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(-12.5, 0.8);
  ctx.quadraticCurveTo(0, 4.4, 12.5, 0.8);
  ctx.stroke();

  // Front double-breasted overlap panel seam
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(4.2 + yawSkew * 2.5, 2.2);
  ctx.lineTo(4.2 + yawSkew * 2.5, 21.0);
  ctx.stroke();

  // Exactly 6 gleaming brass dome buttons (2 columns × 3 rows)
  const btnRows = [6.2, 11.4, 16.6];
  for (const by of btnRows) {
    for (const bx of [-4.2, 4.2]) {
      const x = bx + yawSkew * 2.5;
      const bg = ctx.createRadialGradient(x - 0.6, by - 0.7, 0.2, x, by, 1.9);
      bg.addColorStop(0, p.goldBright);
      bg.addColorStop(0.6, p.goldMain);
      bg.addColorStop(1, p.goldDark);
      ctx.fillStyle = bg;
      ctx.strokeStyle = p.goldDark;
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      ctx.arc(x, by, 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tiny gold gavel lapel pin near left chest shoulder
  ctx.save();
  ctx.translate(10.6 + yawSkew * 1.8, 3.2);
  ctx.rotate(-0.52);
  ctx.strokeStyle = p.goldBright;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 4.2);
  ctx.stroke();
  ctx.fillStyle = p.goldBright;
  drawRoundRect(ctx, -2.0, -1.3, 4.0, 1.8, 0.5);
  ctx.fill();
  ctx.restore();

  // --- Right Wing (viewer's left) + Golden Gavel-Whisk ---
  ctx.save();
  const rWingRot = -0.18 - wingFlap * 0.85 - gavelStrike * 0.92 + sleepBlend * 0.28;
  const rWingX = -18.5 - flightBlend * 6.5;
  const rWingY = 5.5 - flightBlend * 2.2;
  ctx.translate(rWingX, rWingY);
  ctx.rotate(rWingRot);

  if (showProps) {
    // Gavel-Whisk held prominently upright (tilts & strikes cleanly on celebrate!)
    drawGavelWhisk(ctx, -4.8 - flightBlend * 3.5, -1.5, -0.35 - gavelStrike * 0.72 + wingFlap * 0.15, 0.94, p);
  }

  // Scalloped feathered right wing
  const rwScaleX = 1 + flightBlend * 0.68;
  ctx.save();
  ctx.scale(rwScaleX, 1);
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(-1.2, 4.2, 6.2, 10.6, 0.25, 0, Math.PI * 2);
  ctx.fill();
  drawFeatherScale(ctx, -2.8, 1.2, 3.5, 4.4, 0.45, p);
  drawFeatherScale(ctx, -0.4, 2.2, 3.4, 4.3, 0.2, p);
  drawFeatherScale(ctx, -3.2, 6.5, 3.5, 4.6, 0.5, p);
  drawFeatherScale(ctx, -0.5, 7.6, 3.4, 4.5, 0.2, p);
  ctx.restore();
  ctx.restore();

  // --- Left Wing (viewer's right) + Wooden "Case Brief" Clipboard ---
  ctx.save();
  const lWingRot = 0.18 + wingFlap * 0.85 - briefPeek * 0.28 - sleepBlend * 0.28;
  const lWingX = 18.5 + flightBlend * 6.5;
  const lWingY = 5.5 - flightBlend * 2.2 - briefPeek * 1.8;
  ctx.translate(lWingX, lWingY);
  ctx.rotate(lWingRot);

  if (showProps) {
    drawCaseBrief(ctx, 6.2 + flightBlend * 3.5, 1.8 - briefPeek * 2.0, 0.22 - briefPeek * 0.12 - wingFlap * 0.12, 0.92, p);
  }

  // Scalloped feathered left wing
  const lwScaleX = 1 + flightBlend * 0.68;
  ctx.save();
  ctx.scale(lwScaleX, 1);
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(1.2, 4.2, 6.2, 10.6, -0.25, 0, Math.PI * 2);
  ctx.fill();
  drawFeatherScale(ctx, 2.8, 1.2, 3.5, 4.4, -0.45, p);
  drawFeatherScale(ctx, 0.4, 2.2, 3.4, 4.3, -0.2, p);
  drawFeatherScale(ctx, 3.2, 6.5, 3.5, 4.6, -0.5, p);
  drawFeatherScale(ctx, 0.5, 7.6, 3.4, 4.5, -0.2, p);
  ctx.restore();
  ctx.restore();

  // --- Articulated Head Group ---
  ctx.save();
  ctx.translate(yawSkew * 1.8, -11.5);
  ctx.rotate(headTilt + sleepBlend * 0.11);

  // Crown feather dome
  const headG = ctx.createRadialGradient(-5, -8, 2, 0, 0, 22);
  headG.addColorStop(0, p.featherLight);
  headG.addColorStop(0.55, p.featherMid);
  headG.addColorStop(1, p.featherDark);
  ctx.fillStyle = headG;
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20.8, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle crown scalloped feathers along brow & chest bib
  drawFeatherScale(ctx, -6.5, -10.8, 3.4, 3.6, -0.2, p);
  drawFeatherScale(ctx, 0, -11.4, 3.6, 3.8, 0, p);
  drawFeatherScale(ctx, 6.5, -10.8, 3.4, 3.6, 0.2, p);

  // Chin/throat scalloped collar feathers overlapping top of chef coat
  drawFeatherScale(ctx, -6.8, 11.4, 3.7, 3.8, -0.25, p);
  drawFeatherScale(ctx, 0, 12.2, 4.0, 4.1, 0, p);
  drawFeatherScale(ctx, 6.8, 11.4, 3.7, 3.8, 0.25, p);

  // Swept horned-owl ear tufts
  drawEarTuft(ctx, -14.5, -8.5, -1, -0.18 + breath * 0.04, p);
  drawEarTuft(ctx, 14.5, -8.5, 1, -0.18 + breath * 0.04, p);

  // Recessed heart-shaped steel-blue facial discs rimmed in gold
  const drawDisc = (dx: number) => {
    const dg = ctx.createRadialGradient(dx, 0.2, 1.5, dx, 0.5, 10.6);
    dg.addColorStop(0, p.discInner);
    dg.addColorStop(0.75, p.discFill);
    dg.addColorStop(1, p.featherDark);
    ctx.fillStyle = dg;
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.ellipse(dx, 0.6, 9.8, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawDisc(-8.6 + yawSkew * 1.4);
  drawDisc(8.6 + yawSkew * 1.4);

  // --- Expressive Eyes (Right = golden amber open/blink, Left = signature knowing wink!) ---
  const rEx = -8.6 + yawSkew * 1.4;
  const lEx = 8.6 + yawSkew * 1.4;
  const eyeY = 0.5;
  const rClose = clamp(Math.max(rightBlink, sleepBlend), 0, 1);
  const lClose = clamp(Math.max(winkAmount, sleepBlend), 0, 1);

  const drawEye = (ex: number, closeAmt: number, isWinkSide: boolean) => {
    if (closeAmt > 0.62) {
      // Cozy closed / smiling wink arc
      ctx.strokeStyle = p.eyePupil;
      ctx.lineWidth = 1.85;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (sleepBlend > 0.65) {
        // Sleepy downward crescent
        ctx.arc(ex, eyeY + 0.3, 4.6, 0.2, Math.PI - 0.2, false);
      } else if (isWinkSide) {
        // Happy upward knowing wink smile!
        ctx.arc(ex, eyeY + 2.0, 4.8, Math.PI + 0.28, -0.28, false);
      } else {
        ctx.moveTo(ex - 4.4, eyeY + 0.5);
        ctx.quadraticCurveTo(ex, eyeY + 2.2, ex + 4.4, eyeY + 0.5);
      }
      ctx.stroke();
    } else {
      // Full volumetric golden-amber owl eye
      ctx.save();
      ctx.translate(ex, eyeY);
      const openScaleY = 1 - closeAmt * 0.8;
      ctx.scale(1, Math.max(0.2, openScaleY));

      const irisG = ctx.createRadialGradient(-0.8, -0.8, 1.0, 0, 0, 6.2);
      irisG.addColorStop(0, p.eyeIrisInner);
      irisG.addColorStop(0.75, p.eyeIrisOuter);
      irisG.addColorStop(1, '#451a03');
      ctx.fillStyle = irisG;
      ctx.strokeStyle = p.eyePupil;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, 5.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Gaze-tracking pupil
      const px = clamp(lookX, -1, 1) * 1.45;
      const py = clamp(lookY, -1, 1) * 1.25;
      ctx.fillStyle = p.eyePupil;
      ctx.beginPath();
      ctx.arc(px, py, 3.15, 0, Math.PI * 2);
      ctx.fill();

      // Crisp dual specular catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.5, py - 1.6, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + 1.4, py + 1.2, 0.62, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  };

  drawEye(rEx, rClose, false);
  drawEye(lEx, lClose, true);

  // --- Gold-Wire Round Spectacles & Glass Glint ---
  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(rEx, eyeY, 7.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(lEx, eyeY, 7.6, 0, Math.PI * 2);
  ctx.stroke();

  // Nose bridge + tiny rim glints
  ctx.beginPath();
  ctx.moveTo(rEx + 7.6, eyeY - 0.6);
  ctx.quadraticCurveTo(yawSkew * 1.4, eyeY - 2.4, lEx - 7.6, eyeY - 0.6);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(rEx - 4.2, eyeY - 3.6);
  ctx.lineTo(rEx - 1.2, eyeY - 5.2);
  ctx.moveTo(lEx - 4.2, eyeY - 3.6);
  ctx.lineTo(lEx - 1.2, eyeY - 5.2);
  ctx.stroke();

  // --- Curved Hooked Golden Beak ---
  const bx = yawSkew * 1.9;
  const beakG = ctx.createLinearGradient(bx - 3, 1.5, bx + 3, 9.2);
  beakG.addColorStop(0, p.goldBright);
  beakG.addColorStop(0.5, p.beakTop);
  beakG.addColorStop(1, p.beakBottom);
  ctx.fillStyle = beakG;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(bx - 3.1, 2.2);
  ctx.quadraticCurveTo(bx, 0.2, bx + 3.1, 2.2);
  ctx.quadraticCurveTo(bx + 2.2, 6.8, bx, 8.8);
  ctx.quadraticCurveTo(bx - 2.2, 6.8, bx - 3.1, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle beak shine ridge
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(bx - 0.7, 3.2, 0.85, 1.6, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // --- Puffy White Pleated Chef Toque with Gold Scales Emblem ---
  drawChefToque(ctx, yawSkew * 1.0, -16.8 + toqueBob * 1.5, 0.96, headTilt * 0.45 - 0.04, p);

  ctx.restore(); // end head
  ctx.restore(); // end body bob/squash
  ctx.restore(); // end scale
}

/**
 * SIDE PROFILE VIEW — matches LEFT SIDE / RIGHT SIDE panels of turnaround sheet
 * Stride-locked strictly 2 chunky 3-toed golden talons flush at footBaseY = 24.5.
 */
interface SideDrawParams {
  p: OwlPalette;
  breath: number;
  stridePhase: number;
  toqueBob: number;
  headTilt: number;
  blink: number;
  flightBlend: number;
  wingPhase: number;
  facingDir: 1 | -1; // 1 = facing right (RIGHT SIDE view), -1 = facing left (LEFT SIDE view)
}

function drawOwlSideLocal(ctx: CanvasRenderingContext2D, params: SideDrawParams): void {
  const { p, breath, stridePhase, toqueBob, headTilt, blink, flightBlend, wingPhase, facingDir } = params;
  ctx.save();
  ctx.scale(facingDir, 1);

  const bobY = breath * 0.9 + Math.abs(Math.sin(stridePhase)) * -1.4 * (1 - flightBlend) - flightBlend * 2.5;
  const wingFlap = Math.sin(wingPhase) * flightBlend;

  // Fan tail extending diagonally behind coat hem
  drawFanTail(ctx, -17.5, 14.5 + bobY, 0.65 + flightBlend * 0.35, 0.92, 0.88, p);

  // Stride-locked pair of strictly 2 chunky 3-toed golden talons
  const strideX = Math.sin(stridePhase) * 4.2 * (1 - flightBlend);
  const liftA = Math.max(0, Math.cos(stridePhase)) * 2.2 * (1 - flightBlend);
  const liftB = Math.max(0, -Math.cos(stridePhase)) * 2.2 * (1 - flightBlend);

  ctx.save();
  ctx.globalAlpha = 0.88;
  drawTalonFoot(ctx, -strideX * 0.85, 22.8 - liftB - flightBlend * 1.4, 0.96, p, flightBlend);
  ctx.restore();
  drawTalonFoot(ctx, strideX + 2.2, 22.8 - liftA - flightBlend * 1.4, 1.04, p, flightBlend);

  ctx.save();
  ctx.translate(0, bobY);

  // Far prop peeking out in front (Case Brief edge or Gavel-Whisk!)
  if (facingDir === 1) {
    drawCaseBrief(ctx, 16.5, 6.5, 0.16, 0.72, p);
  } else {
    drawGavelWhisk(ctx, 16.5, 3.0, -0.25, 0.76, p);
  }

  // Round plump owl body wrapped in tailored side chef coat
  const bg = ctx.createRadialGradient(-4, 4, 3, 0, 8, 22);
  bg.addColorStop(0, p.coatLight);
  bg.addColorStop(0.55, p.coatMid);
  bg.addColorStop(1, p.coatDark);
  ctx.fillStyle = bg;
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(0.5, 9.2, 16.5, 12.2, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front coat hem buttons peeking along curved chest edge
  for (const by of [6.5, 11.4, 16.2]) {
    ctx.fillStyle = p.goldMain;
    ctx.beginPath();
    ctx.arc(13.8, by, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Near feathered wing (sweeps cleanly in flight!)
  ctx.save();
  ctx.translate(-2.0, 5.2);
  ctx.rotate(0.18 - wingFlap * 0.95);
  const wScale = 1 + flightBlend * 0.55;
  ctx.scale(wScale, 1);

  if (facingDir === 1) {
    drawGavelWhisk(ctx, 12.5, 0.2, 0.35 - wingFlap * 0.2, 0.85, p);
  } else {
    drawCaseBrief(ctx, 11.5, 3.0, 0.28 + wingFlap * 0.12, 0.78, p);
  }

  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(-1.2, 3.8, 9.8, 7.6, -0.35, 0, Math.PI * 2);
  ctx.fill();
  drawFeatherScale(ctx, -4.5, 2.2, 3.5, 4.1, -0.45, p);
  drawFeatherScale(ctx, -0.2, 3.2, 3.4, 4.1, -0.3, p);
  drawFeatherScale(ctx, 4.0, 4.4, 3.3, 4.0, -0.2, p);
  drawFeatherScale(ctx, -2.5, 7.0, 3.5, 4.2, -0.4, p);
  drawFeatherScale(ctx, 1.8, 7.6, 3.3, 4.0, -0.25, p);
  ctx.restore();

  // Head silhouette (side profile)
  ctx.save();
  ctx.translate(2.2, -10.2);
  ctx.rotate(headTilt * 0.55);

  const hg = ctx.createRadialGradient(-2, -6, 2, 0, 0, 19);
  hg.addColorStop(0, p.featherLight);
  hg.addColorStop(0.55, p.featherMid);
  hg.addColorStop(1, p.featherDark);
  ctx.fillStyle = hg;
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17.5, 15.2, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Scalloped crown feathers on side of head
  drawFeatherScale(ctx, -9.2, -4.2, 3.4, 3.6, -0.35, p);
  drawFeatherScale(ctx, -3.5, -5.0, 3.3, 3.5, -0.25, p);
  drawFeatherScale(ctx, -10.8, 2.2, 3.4, 3.6, -0.4, p);
  drawFeatherScale(ctx, -4.8, 3.2, 3.3, 3.6, -0.3, p);

  // Swept rear ear tuft
  drawEarTuft(ctx, -10.5, -8.5, -1, 0.25, p);

  // Side recessed facial disc
  ctx.fillStyle = p.discFill;
  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.ellipse(8.2, 0.5, 7.4, 8.2, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Side golden hooked beak
  const bgk = ctx.createLinearGradient(13, -1, 22, 7);
  bgk.addColorStop(0, p.goldBright);
  bgk.addColorStop(0.6, p.beakTop);
  bgk.addColorStop(1, p.beakBottom);
  ctx.fillStyle = bgk;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(14.5, 0.2);
  ctx.quadraticCurveTo(21.5, 2.2, 19.2, 8.2);
  ctx.quadraticCurveTo(16.0, 6.2, 13.8, 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Profile eye (winks playfully when facing LEFT SIDE, open golden-amber on RIGHT SIDE!)
  if (blink > 0.6) {
    ctx.strokeStyle = p.eyePupil;
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(9.4, 2.0, 4.0, Math.PI + 0.3, -0.3, false);
    ctx.stroke();
  } else {
    ctx.fillStyle = p.eyeIrisInner;
    ctx.strokeStyle = p.eyePupil;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(9.4, 0.5, 4.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.eyePupil;
    ctx.beginPath();
    ctx.ellipse(10.8, 0.6, 2.3, 3.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9.8, -1.2, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Round gold spectacles rim + temple arm extending to side of head
  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(9.4, 0.5, 6.2, 7.2, 0.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(3.4, -0.6);
  ctx.lineTo(-9.5, -2.5);
  ctx.stroke();

  // Side chef toque tilted jauntily forward/back
  drawChefToque(ctx, -1.2, -16.8 + toqueBob * 1.4, 0.92, -0.18, p);

  ctx.restore(); // head
  ctx.restore(); // body
  ctx.restore(); // facing flip
}

/**
 * TOP-DOWN BIRD'S-EYE VIEW — matches TOP VIEW panel of turnaround sheet
 * Forward = -Y (upward before rotation by heading + PI/2).
 */
interface TopDownDrawParams {
  p: OwlPalette;
  breath: number;
  stridePhase: number;
  wingPhase: number;
  flightBlend: number;
  turnBend: number;
}

function drawOwlTopDownLocal(ctx: CanvasRenderingContext2D, params: TopDownDrawParams): void {
  const { p, breath, stridePhase, wingPhase, flightBlend, turnBend } = params;
  ctx.save();

  const wingFlap = Math.sin(wingPhase) * (0.35 + flightBlend * 0.65);
  const waddle = Math.sin(stridePhase) * 0.09 * (1 - flightBlend);
  ctx.rotate(waddle);

  // Trailing 5-feather gold-edged fan tail bending with turn velocity
  drawFanTail(ctx, turnBend * 7, 16.5, 0.92 + flightBlend * 0.35, -turnBend * 0.85, 0.95, p);

  // Outstretched feathered wings holding Gavel-Whisk (right) & Case Brief (left)
  const wingSpread = 1 + flightBlend * 0.55 + Math.abs(wingFlap) * 0.16;
  ctx.save();
  ctx.translate(-17.5, 0.5);
  ctx.rotate(-0.18 - wingFlap * 0.55);
  ctx.scale(wingSpread, 1);
  drawGavelWhisk(ctx, -5.8, -6.5, -0.45, 0.82, p);
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(-2.5, 1.5, 8.2, 5.2, -0.25, 0, Math.PI * 2);
  ctx.fill();
  drawFeatherScale(ctx, -5.2, 1.2, 3.2, 3.6, -0.35, p);
  drawFeatherScale(ctx, -1.0, 2.0, 3.2, 3.5, -0.2, p);
  ctx.restore();

  ctx.save();
  ctx.translate(17.5, 0.5);
  ctx.rotate(0.18 + wingFlap * 0.55);
  ctx.scale(wingSpread, 1);
  drawCaseBrief(ctx, 7.2, -5.2, 0.35, 0.8, p);
  ctx.fillStyle = p.featherDark;
  ctx.beginPath();
  ctx.ellipse(2.5, 1.5, 8.2, 5.2, 0.25, 0, Math.PI * 2);
  ctx.fill();
  drawFeatherScale(ctx, 5.2, 1.2, 3.2, 3.6, 0.35, p);
  drawFeatherScale(ctx, 1.0, 2.0, 3.2, 3.5, 0.2, p);
  ctx.restore();

  // Plump oval feathered owl shoulders/back dome
  const bodyG = ctx.createRadialGradient(0, -4, 3, 0, 2, 22);
  bodyG.addColorStop(0, p.featherLight);
  bodyG.addColorStop(0.55, p.featherMid);
  bodyG.addColorStop(1, p.featherDark);
  ctx.fillStyle = bodyG;
  ctx.strokeStyle = p.coatSeam;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 1.2, 19.2 + breath * 0.5, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layered gold-tipped shoulder feathers across back
  const rows = [
    { y: -4.2, xs: [-11.5, -4, 4, 11.5] },
    { y: 2.2, xs: [-12.5, -6, 0, 6, 12.5] },
    { y: 8.4, xs: [-9.2, -3, 3, 9.2] },
  ];
  for (const r of rows) {
    for (const x of r.xs) {
      drawFeatherScale(ctx, x, r.y, 3.3, 3.6, x * 0.015, p);
    }
  }

  // Forward hooked golden beak & spectacle rims peeking under brow
  ctx.fillStyle = p.beakTop;
  ctx.strokeStyle = p.goldDark;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-3.2, -14.2);
  ctx.quadraticCurveTo(0, -20.5, 3.2, -14.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = p.goldMain;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-7.8, -12.6, 5.2, 2.5, 0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(7.8, -12.6, 5.2, 2.5, -0.25, 0, Math.PI * 2);
  ctx.stroke();

  // Swept ear tufts pointing outward/back
  drawEarTuft(ctx, -14.5, -8.2, -1, 0.65, p);
  drawEarTuft(ctx, 14.5, -8.2, 1, 0.65, p);

  // Crowned pleated white chef toque seen from bird's-eye angle!
  ctx.save();
  ctx.translate(0, -1.0);
  const tg = ctx.createRadialGradient(-3, -3, 2, 0, 0, 14.5);
  tg.addColorStop(0, p.toqueTop);
  tg.addColorStop(0.65, p.toqueMid);
  tg.addColorStop(1, p.toqueShade);
  ctx.fillStyle = tg;
  ctx.strokeStyle = p.toqueStroke;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const na = ((i + 1) / 8) * Math.PI * 2;
    const ma = (a + na) * 0.5;
    const rIn = 10.6;
    const rOut = 14.0;
    if (i === 0) ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.quadraticCurveTo(Math.cos(ma) * rOut, Math.sin(ma) * rOut, Math.cos(na) * rIn, Math.sin(na) * rIn);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Radiating pleat lines
  ctx.strokeStyle = p.toqueShade;
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 3.0, Math.sin(a) * 3.0);
    ctx.lineTo(Math.cos(a) * 10.6, Math.sin(a) * 10.6);
    ctx.stroke();
  }

  // Forward band edge peeking tiny gold Scales emblem
  drawTinyScales(ctx, 0, -9.8, 0.72, p);
  if (isHolidaySeason()) {
    drawHolidayHolly(ctx, 8.8, -6.8, 0.72);
  }
  ctx.restore();

  ctx.restore();
}

/** Compact 36×36 docked header portrait loop */
function drawOwlDockedOnCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  palette: OwlPalette,
  time: number,
  hopOffset: number,
  winkAmount: number,
  blinkAmount: number
): void {
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size / 2, size * 0.62 - hopOffset);
  drawOwlFront3Quarter(ctx, {
    p: palette,
    time,
    breath: Math.sin(time * 2.2),
    headTilt: Math.sin(time * 1.1) * 0.06,
    toqueBob: Math.sin(time * 2.2 + 0.6) * 0.4,
    lookX: Math.sin(time * 0.8) * 0.35,
    lookY: Math.cos(time * 0.5) * 0.15,
    rightBlink: blinkAmount,
    winkAmount,
    sleepBlend: 0,
    flightBlend: 0,
    wingPhase: 0,
    gavelStrike: 0,
    briefPeek: 0,
    footStride: 0,
    yawSkew: 0,
    showProps: false,
    scale: size / 66,
  });
  ctx.restore();
}

// ---------- Autonomous Engine Controller ----------

class SueChefOwlEngine {
  private layerEl: HTMLDivElement | null = null;
  private actorEl: HTMLDivElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private bubbleEl: HTMLDivElement | null = null;
  private bubbleTimer: number | null = null;

  private dockCanvas: HTMLCanvasElement | null = null;
  private dockAnimFrame: number | null = null;
  private dockHop = 0;
  private dockHopVel = 0;
  private dockWinkTimer = 0;

  private animFrame: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private destroyed = false;
  private modalObserver: MutationObserver | null = null;

  // Config & context
  private mode: MascotMode = 'roaming';
  private roamArea: MascotRoamArea = 'all';
  private contextSnapshot: OwlContextSnapshot = {
    theme: 'chambers-onyx',
    workstation: 'home',
    caseTitle: 'Active Matter',
    jurisdiction: 'CA',
    evidenceCount: 0,
    preponderancePct: 50,
    totalDamages: 0,
    currencySymbol: '$',
    meritScore: 0,
    isAnyModalOpen: false,
  };

  // Spatial state
  private x = 180;
  private y = 500;
  private targetX = 180;
  private targetY = 500;
  private edge: RimEdge = 'bottom';
  private dir: 1 | -1 = 1;
  private visualAngle = 0;
  private heading = 0;
  private surfaceBlend = 0; // 0 = screen edge, 1 = on-page
  private flightBlend = 0;  // 0 = perched/walking, 1 = flapping in flight
  private wingPhase = 0;
  private stridePhase = 0;
  private turnBend = 0;

  // Corner turn arc state
  private cornerStartEdge: RimEdge = 'bottom';
  private cornerEndEdge: RimEdge = 'right';
  private cornerCx = 0;
  private cornerCy = 0;
  private cornerStartA = 0;
  private cornerEndA = 0;
  private cornerProgress = 0;

  // Flight bezier arc state
  private flightStartX = 0;
  private flightStartY = 0;
  private flightCtrlX = 0;
  private flightCtrlY = 0;
  private flightEndX = 0;
  private flightEndY = 0;
  private flightProgress = 0;
  private flightDuration = 0.85;
  private flightGoalEdge: RimEdge = 'bottom';
  private flightOnComplete: 'page_perch' | 'page_crawl' | 'perch' | 'patrol' = 'page_perch';

  // Yaw turnaround state
  private yawProgress = 0;
  private yawFromDir: 1 | -1 = 1;
  private yawToDir: 1 | -1 = -1;

  // State machine
  private state: OwlState = 'perch';
  private stateTimer = 3.2;
  private lastActivityMs = Date.now();
  private sleepBlend = 0;
  private isModalDodging = false;

  // Micro-expressions
  private blinkTimer = 3.4;
  private blinkProgress = 0;
  private winkTimer = 5.0;
  private winkActive = 0; // 0..1 manual/auto wink
  private restingWink = 0.25; // subtle knowing smirk hint on left eye
  private headTilt = 0;
  private targetHeadTilt = 0;
  private briefPeek = 0;
  private gavelStrike = 0;
  private toqueBob = 0;
  private cursorX = 200;
  private cursorY = 300;
  private sparkles: Sparkle[] = [];
  private zGlyphs: ZGlyph[] = [];
  private zSpawnTimer = 0;
  private bubbleIndex = 0;

  // Dragging
  private dragPointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private dragPrevX = 0;
  private dragPrevY = 0;

  // Bound listeners for clean teardown
  private onResize = () => this.handleResize();
  private onPointerMoveWin = (e: PointerEvent) => {
    this.cursorX = e.clientX;
    this.cursorY = e.clientY;
    if (this.dragPointerId === e.pointerId) {
      this.handleDragMove(e);
    }
  };
  private onPointerUpWin = (e: PointerEvent) => {
    if (this.dragPointerId === e.pointerId) {
      this.handleDragEnd(e);
    }
  };
  private onVisibilityChange = () => {
    if (!document.hidden && this.mode === 'roaming' && !this.destroyed) {
      this.lastTs = performance.now();
      this.scheduleFrame();
    }
  };

  constructor() {
    try {
      const savedMode = localStorage.getItem(STORAGE_MODE_KEY);
      if (savedMode === 'roaming' || savedMode === 'docked' || savedMode === 'off') {
        this.mode = savedMode;
      }
      const savedArea = localStorage.getItem(STORAGE_ROAM_AREA_KEY);
      if (savedArea === 'all' || savedArea === 'edges') {
        this.roamArea = savedArea;
      }
    } catch (_) {
      // Ignore storage access restrictions
    }
  }

  public init(initialContext?: Partial<OwlContextSnapshot>): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this.layerEl && document.body.contains(this.layerEl)) return;

    this.destroyed = false;
    if (initialContext) {
      this.contextSnapshot = { ...this.contextSnapshot, ...initialContext };
    }

    // Build dedicated non-blocking overlay layer
    const layer = document.createElement('div');
    layer.id = 'suechef-owl-layer';
    layer.setAttribute('aria-hidden', 'false');

    const actor = document.createElement('div');
    actor.id = 'suechef-owl-actor';
    actor.setAttribute('role', 'button');
    actor.setAttribute('aria-label', 'Judge Hoot — Tap for case tip or drag to perch');

    const canvas = document.createElement('canvas');
    canvas.id = 'suechef-owl-canvas';
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    canvas.style.width = `${CANVAS_SIZE}px`;
    canvas.style.height = `${CANVAS_SIZE}px`;
    canvas.style.display = 'block';

    const bubble = document.createElement('div');
    bubble.id = 'suechef-owl-bubble';
    bubble.setAttribute('role', 'status');

    actor.appendChild(canvas);
    layer.appendChild(actor);
    layer.appendChild(bubble);
    document.body.appendChild(layer);

    this.layerEl = layer;
    this.actorEl = actor;
    this.canvasEl = canvas;
    this.ctx = canvas.getContext('2d');
    this.bubbleEl = bubble;

    this.syncCanvasDpr();
    const bounds = this.getSafeBounds();
    this.edge = 'bottom';
    this.x = clamp(bounds.right - 68, bounds.left + EDGE_INSET, bounds.right - EDGE_INSET);
    this.y = bounds.bottom - EDGE_INSET;
    this.visualAngle = 0;
    this.state = 'perch';
    this.stateTimer = 2.6;
    this.lastActivityMs = Date.now();
    this.applyActorTransform();

    // Pointer interaction
    actor.addEventListener('pointerdown', (e: PointerEvent) => this.handleDragStart(e));

    window.addEventListener('resize', this.onResize);
    window.addEventListener('pointermove', this.onPointerMoveWin, { passive: true });
    window.addEventListener('pointerup', this.onPointerUpWin);
    window.addEventListener('pointercancel', this.onPointerUpWin);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.onResize);
    }

    // Watch DOM for modal overlays opening/closing (e.g., More drawer)
    if (typeof MutationObserver !== 'undefined') {
      let pendingCheck: number | null = null;
      this.modalObserver = new MutationObserver((mutations) => {
        if (pendingCheck !== null) return;
        let relevant = false;
        for (let i = 0; i < mutations.length; i++) {
          const target = mutations[i].target;
          if (this.layerEl && (target === this.layerEl || this.layerEl.contains(target))) {
            continue;
          }
          relevant = true;
          break;
        }
        if (!relevant) return;
        pendingCheck = window.setTimeout(() => {
          pendingCheck = null;
          if (!this.destroyed) this.checkAutoDodge();
        }, 20);
      });
      this.modalObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-owl-modal-overlay'],
      });
    }

    // Expose verification & control handle
    (window as unknown as Record<string, unknown>).SueChefOwl = this.getPublicHandle();

    this.applyModeVisibility();
    this.checkAutoDodge();
    this.lastTs = performance.now();
    this.scheduleFrame();

    // Subtle welcome wink & greeting once settled
    if (this.mode === 'roaming' && !this.isModalDodging) {
      this.winkActive = 1;
      setTimeout(() => {
        if (!this.destroyed && this.mode === 'roaming' && !this.isModalDodging) {
          if (isHolidaySeason()) {
            this.showBubble("Season's greetings! Court is in festive session. 🎄⚖️", 4200);
          }
        }
      }, 1400);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.animFrame !== null) {
      cancelAnimationFrame(this.animFrame);
      this.animFrame = null;
    }
    if (this.dockAnimFrame !== null) {
      cancelAnimationFrame(this.dockAnimFrame);
      this.dockAnimFrame = null;
    }
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
    if (this.modalObserver) {
      this.modalObserver.disconnect();
      this.modalObserver = null;
    }
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointerMoveWin);
    window.removeEventListener('pointerup', this.onPointerUpWin);
    window.removeEventListener('pointercancel', this.onPointerUpWin);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.onResize);
    }
    if (this.layerEl && this.layerEl.parentElement) {
      this.layerEl.parentElement.removeChild(this.layerEl);
    }
    this.layerEl = null;
    this.actorEl = null;
    this.canvasEl = null;
    this.ctx = null;
    this.bubbleEl = null;
    this.dockCanvas = null;

    const win = window as unknown as Record<string, unknown>;
    if (win.SueChefOwl && (win.SueChefOwl as { _owner?: SueChefOwlEngine })._owner === this) {
      delete win.SueChefOwl;
    }
  }

  private getPublicHandle() {
    return {
      _owner: this,
      getState: () => ({
        mode: this.mode,
        roamArea: this.roamArea,
        state: this.state,
        edge: this.edge,
        x: Math.round(this.x),
        y: Math.round(this.y),
        surfaceBlend: Number(this.surfaceBlend.toFixed(2)),
        flightBlend: Number(this.flightBlend.toFixed(2)),
        sleepBlend: Number(this.sleepBlend.toFixed(2)),
        isModalDodging: this.isModalDodging,
        visualAngleDeg: Math.round((this.visualAngle * 180) / Math.PI),
        headingDeg: Math.round((this.heading * 180) / Math.PI),
        layerOpacity: this.layerEl ? getComputedStyle(this.layerEl).opacity : '0',
      }),
      setMode: (mode: MascotMode) => this.setMode(mode),
      setRoamArea: (area: MascotRoamArea) => this.setRoamArea(area),
      crawlOnPage: (tx?: number, ty?: number) => this.crawlOnPage(tx, ty),
      flutterToPage: (tx?: number, ty?: number) => this.flutterToPage(tx, ty),
      returnToEdge: (edge?: RimEdge) => this.returnToEdge(edge),
      celebrate: (message?: string) => this.celebrate(message),
      winkNow: () => this.winkNow(),
      sleepNow: () => this.sleepNow(),
      checkAutoDodge: (externalModalOpen?: boolean) => this.checkAutoDodge(externalModalOpen),
    };
  }

  public syncCanvasDpr(): void {
    if (!this.canvasEl || !this.ctx) return;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    this.canvasEl.width = Math.round(CANVAS_SIZE * dpr);
    this.canvasEl.height = Math.round(CANVAS_SIZE * dpr);
    this.canvasEl.style.width = `${CANVAS_SIZE}px`;
    this.canvasEl.style.height = `${CANVAS_SIZE}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public updateContext(partial: Partial<OwlContextSnapshot>): void {
    const prevModal = this.contextSnapshot.isAnyModalOpen;
    this.contextSnapshot = { ...this.contextSnapshot, ...partial };
    if (partial.isAnyModalOpen !== undefined && partial.isAnyModalOpen !== prevModal) {
      this.checkAutoDodge(partial.isAnyModalOpen);
    }
  }

  public setMode(mode: MascotMode): void {
    this.mode = mode;
    try { localStorage.setItem(STORAGE_MODE_KEY, mode); } catch (_) {}
    this.applyModeVisibility();
    if (mode === 'roaming') {
      this.checkAutoDodge(this.contextSnapshot.isAnyModalOpen);
      this.wakeUp();
      this.lastTs = performance.now();
      this.scheduleFrame();
    } else if (mode === 'off') {
      this.hideBubble();
    }
  }

  public setRoamArea(area: MascotRoamArea): void {
    this.roamArea = area;
    try { localStorage.setItem(STORAGE_ROAM_AREA_KEY, area); } catch (_) {}
    if (area === 'edges' && (this.surfaceBlend > 0.08 || this.state === 'page_crawl' || this.state === 'page_perch' || this.state === 'flutter_to_page' || this.state === 'page_flutter')) {
      this.returnToEdge();
    }
  }

  public triggerEvent(detail: OwlEventDetail): void {
    if (this.mode === 'docked') {
      this.dockHopVel = 155;
      this.dockWinkTimer = 1.6;
      return;
    }
    if (this.mode !== 'roaming') return;
    if (detail.type === 'evidence_added') {
      this.celebrate(`Exhibit stamped${detail.exhibitTag ? ` (${detail.exhibitTag})` : ''}! Your burden grows stronger. ⚖️`);
    } else if (detail.type === 'case_exported') {
      this.celebrate('Case bundle sealed offline. Air-tight docket! 📁✓');
    } else if (detail.type === 'preponderance_met') {
      this.celebrate(`Overruled! ${detail.percent ?? 51}% preponderance met — scales tip your way! ⚖️`);
    } else if (detail.message) {
      this.celebrate(detail.message);
    }
  }

  public attachHeaderCanvas(canvas: HTMLCanvasElement): void {
    this.dockCanvas = canvas;
    if (this.dockAnimFrame !== null) {
      cancelAnimationFrame(this.dockAnimFrame);
    }
    let last = performance.now();
    let dockBlinkT = 3.2;
    let dockBlinkP = 0;

    const tick = (ts: number) => {
      if (this.destroyed || !this.dockCanvas || this.dockCanvas !== canvas) return;
      const dt = clamp((ts - last) / 1000, 0.001, 0.05);
      last = ts;

      const size = 36;
      const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }

      // Hop physics
      if (this.dockHop > 0 || this.dockHopVel !== 0) {
        this.dockHop += this.dockHopVel * dt;
        this.dockHopVel -= 620 * dt;
        if (this.dockHop <= 0) {
          this.dockHop = 0;
          this.dockHopVel = 0;
        }
      }

      dockBlinkT -= dt;
      if (dockBlinkT <= 0) {
        dockBlinkP += dt * 7;
        if (dockBlinkP >= 2) {
          dockBlinkP = 0;
          dockBlinkT = 2.8 + Math.random() * 3.5;
        }
      }
      const blinkAmt = dockBlinkP > 0 ? Math.sin(clamp(dockBlinkP, 0, 1) * Math.PI) : 0;

      if (this.dockWinkTimer > 0) this.dockWinkTimer = Math.max(0, this.dockWinkTimer - dt);
      const winkAmt = this.dockWinkTimer > 0 ? 1 : 0.25;

      const dctx = canvas.getContext('2d');
      if (dctx) {
        drawOwlDockedOnCanvas(
          dctx,
          size,
          getPalette(this.contextSnapshot.theme),
          ts / 1000,
          this.dockHop * 0.14,
          winkAmt,
          blinkAmt
        );
      }
      this.dockAnimFrame = requestAnimationFrame(tick);
    };
    this.dockAnimFrame = requestAnimationFrame(tick);
  }

  public detachHeaderCanvas(canvas: HTMLCanvasElement): void {
    if (this.dockCanvas === canvas) {
      this.dockCanvas = null;
      if (this.dockAnimFrame !== null) {
        cancelAnimationFrame(this.dockAnimFrame);
        this.dockAnimFrame = null;
      }
    }
  }

  public triggerDockedTap(): void {
    this.dockHopVel = 190;
    this.dockWinkTimer = 1.8;
    sound.playSuccessChime();
  }

  private applyModeVisibility(): void {
    if (!this.layerEl) return;
    if (this.mode === 'roaming') {
      this.layerEl.style.display = 'block';
    } else {
      this.layerEl.style.display = 'none';
    }
  }

  private handleResize(): void {
    this.syncCanvasDpr();
    this.checkAutoDodge();
    const b = this.getSafeBounds();
    this.x = clamp(this.x, b.left + EDGE_INSET, b.right - EDGE_INSET);
    this.y = clamp(this.y, b.top + EDGE_INSET, b.bottom - EDGE_INSET);
    this.applyActorTransform();
  }

  private getSafeBounds() {
    const vw = window.innerWidth || 412;
    const vh = window.visualViewport ? window.visualViewport.height : (window.innerHeight || 915);

    let top = 56;
    const header = document.querySelector('header');
    if (header) {
      const hr = header.getBoundingClientRect();
      if (hr.height > 20 && hr.bottom > 20) top = Math.max(52, Math.round(hr.bottom));
    }

    let bottom = vh - 66;
    const nav = document.querySelector('[data-suechef-bottom-nav="true"]') as HTMLElement | null;
    if (nav) {
      const nr = nav.getBoundingClientRect();
      if (nr.height > 20 && nr.top < vh) bottom = Math.min(bottom, Math.round(nr.top));
    }
    const footer = document.querySelector('footer');
    if (footer) {
      const fr = footer.getBoundingClientRect();
      if (fr.height > 10 && fr.top < bottom && fr.top > top + 120) {
        bottom = Math.round(fr.top);
      }
    }

    return {
      left: 0,
      right: vw,
      top: Math.min(top, vh - 180),
      bottom: Math.max(bottom, top + 120),
    };
  }

  private getKeepOutRects(): DOMRect[] {
    const els = document.querySelectorAll('[data-owl-keepout="true"]');
    const rects: DOMRect[] = [];
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 24 && r.height > 24) rects.push(r);
    });
    return rects;
  }

  private findSafePageSpot(prefX?: number, prefY?: number): { x: number; y: number } {
    const b = this.getSafeBounds();
    const minX = b.left + 58;
    const maxX = Math.max(minX + 10, b.right - 58);
    const minY = b.top + 64;
    const maxY = Math.max(minY + 10, b.bottom - 62);
    const keepOuts = this.getKeepOutRects();

    const isClear = (px: number, py: number) => {
      for (const r of keepOuts) {
        if (px > r.left - 34 && px < r.right + 34 && py > r.top - 34 && py < r.bottom + 34) {
          return false;
        }
      }
      return true;
    };

    if (prefX !== undefined && prefY !== undefined) {
      const cx = clamp(prefX, minX, maxX);
      const cy = clamp(prefY, minY, maxY);
      if (isClear(cx, cy)) return { x: cx, y: cy };
    }

    // Try 18 candidate spots inside safe interior
    for (let i = 0; i < 18; i++) {
      const cx = lerp(minX, maxX, 0.14 + Math.random() * 0.72);
      const cy = lerp(minY, maxY, 0.18 + Math.random() * 0.72);
      if (isClear(cx, cy)) return { x: cx, y: cy };
    }

    // Fallback to lower-right corner below keep-out stage
    return { x: maxX - 18, y: maxY - 12 };
  }

  public checkAutoDodge(externalModalOpen?: boolean): boolean {
    if (externalModalOpen !== undefined) {
      this.contextSnapshot.isAnyModalOpen = externalModalOpen;
    }

    let modalFound = Boolean(this.contextSnapshot.isAnyModalOpen);

    if (!modalFound) {
      const overlays = document.querySelectorAll('[data-owl-modal-overlay="true"], div.fixed.inset-0.z-50');
      overlays.forEach((el) => {
        const htmlEl = el as HTMLElement;
        const cs = getComputedStyle(htmlEl);
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05) {
          const r = htmlEl.getBoundingClientRect();
          if (r.width > 120 && r.height > 120) modalFound = true;
        }
      });
    }

    // Dodge virtual keyboard on mobile
    if (!modalFound && window.visualViewport) {
      const ih = window.innerHeight || 0;
      if (ih > 300 && window.visualViewport.height < ih * 0.72) {
        modalFound = true;
      }
    }

    const changed = this.isModalDodging !== modalFound;
    this.isModalDodging = modalFound;
    if (this.layerEl) {
      const hasClass = this.layerEl.classList.contains('owl-dodged');
      if (hasClass !== modalFound) {
        this.layerEl.classList.toggle('owl-dodged', modalFound);
      }
    }
    if (changed && modalFound) this.hideBubble();
    return modalFound;
  }

  private wakeUp(): void {
    this.lastActivityMs = Date.now();
    this.sleepBlend = 0;
    if (this.state === 'sleep') {
      this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
      this.stateTimer = 2.6 + Math.random() * 2.2;
    }
  }

  public winkNow(): void {
    this.wakeUp();
    this.winkActive = 1.0;
    this.winkTimer = 1.4;
    this.spawnSparkles(this.x - 6, this.y - 18, 6);
  }

  public sleepNow(): void {
    this.sleepBlend = 1.0;
    this.state = 'sleep';
    this.flightBlend = 0;
    this.hideBubble();
  }

  public celebrate(message?: string): void {
    this.wakeUp();
    this.state = 'celebrate';
    this.stateTimer = 2.35;
    this.gavelStrike = 1.0;
    this.winkActive = 1.0;
    this.winkTimer = 1.9;
    this.spawnSparkles(this.x - 18, this.y - 24, 14);
    try { sound.playGavelStrike(); } catch (_) {}
    this.showBubble(message || this.pickContextTip(), 4200);
  }

  public flutterToPage(tx?: number, ty?: number): void {
    this.wakeUp();
    this.sleepBlend = 0;
    const spot = this.findSafePageSpot(tx, ty);
    this.flightStartX = this.x;
    this.flightStartY = this.y;
    this.flightEndX = spot.x;
    this.flightEndY = spot.y;
    this.flightCtrlX = (this.x + spot.x) * 0.5 + (Math.random() - 0.5) * 44;
    this.flightCtrlY = Math.min(this.y, spot.y) - 58 - Math.random() * 28;
    this.flightProgress = 0;
    this.flightDuration = clamp(Math.hypot(spot.x - this.x, spot.y - this.y) / 310, 0.65, 1.35);
    this.flightOnComplete = 'page_perch';
    this.state = 'flutter_to_page';
    this.spawnSparkles(this.x, this.y, 6);
  }

  public crawlOnPage(tx?: number, ty?: number): void {
    this.wakeUp();
    this.sleepBlend = 0;
    if (this.surfaceBlend < 0.72) {
      this.flutterToPage(tx, ty);
      this.flightOnComplete = 'page_crawl';
      return;
    }
    const spot = this.findSafePageSpot(tx, ty);
    this.targetX = spot.x;
    this.targetY = spot.y;
    this.state = 'page_crawl';
    this.stateTimer = 6.0;
  }

  public returnToEdge(targetEdge?: RimEdge): void {
    this.wakeUp();
    this.sleepBlend = 0;
    const b = this.getSafeBounds();
    let best: RimEdge = targetEdge || 'bottom';
    if (!targetEdge) {
      const dists: { edge: RimEdge; d: number }[] = [
        { edge: 'bottom', d: Math.abs(b.bottom - EDGE_INSET - this.y) },
        { edge: 'top', d: Math.abs(this.y - (b.top + EDGE_INSET)) },
        { edge: 'left', d: Math.abs(this.x - (b.left + EDGE_INSET)) },
        { edge: 'right', d: Math.abs(b.right - EDGE_INSET - this.x) },
      ];
      dists.sort((a, z) => a.d - z.d);
      best = dists[0].edge;
    }

    let ex = this.x;
    let ey = this.y;
    if (best === 'bottom') {
      ex = clamp(this.x, b.left + CORNER_RADIUS, b.right - CORNER_RADIUS);
      ey = b.bottom - EDGE_INSET;
    } else if (best === 'top') {
      ex = clamp(this.x, b.left + CORNER_RADIUS, b.right - CORNER_RADIUS);
      ey = b.top + EDGE_INSET;
    } else if (best === 'left') {
      ex = b.left + EDGE_INSET;
      ey = clamp(this.y, b.top + CORNER_RADIUS, b.bottom - CORNER_RADIUS);
    } else {
      ex = b.right - EDGE_INSET;
      ey = clamp(this.y, b.top + CORNER_RADIUS, b.bottom - CORNER_RADIUS);
    }

    this.flightStartX = this.x;
    this.flightStartY = this.y;
    this.flightEndX = ex;
    this.flightEndY = ey;
    this.flightCtrlX = (this.x + ex) * 0.5;
    this.flightCtrlY = Math.min(this.y, ey) - 48;
    this.flightProgress = 0;
    this.flightDuration = clamp(Math.hypot(ex - this.x, ey - this.y) / 310, 0.55, 1.25);
    this.flightGoalEdge = best;
    this.flightOnComplete = 'patrol';
    this.state = 'flutter_to_edge';
  }

  private pickContextTip(): string {
    const c = this.contextSnapshot;
    const tips: string[] = [];

    if (isHolidaySeason()) {
      tips.push("Happy Holidays! Even Santa keeps receipts in his Case Brief. 🎄⚖️");
    }

    if (c.workstation === 'home') {
      tips.push(
        c.preponderancePct > 50
          ? `Preponderance met at ${c.preponderancePct}%! Tip the scales higher with Exhibit proof.`
          : `Civil proof sits at ${c.preponderancePct}%. Need 51%+ to win the bench!`
      );
      if (c.totalDamages > 0) {
        tips.push(`Tracking ${c.currencySymbol}${c.totalDamages.toLocaleString()} claimed in ${c.jurisdiction}. Every receipt counts!`);
      }
    } else if (c.workstation === 'claim-kitchen') {
      tips.push("Simmer your facts cleanly: state who, when, and exact dollar loss.");
    } else if (c.workstation === 'evidence-locker') {
      tips.push(`${c.evidenceCount} item${c.evidenceCount === 1 ? '' : 's'} logged! SHA-256 stamps protect integrity.`);
    } else if (c.workstation === 'pleading-builder') {
      tips.push("Numbered lines keep judges happy. Short, factual paragraphs win.");
    } else if (c.workstation === 'settlement-matrix') {
      tips.push("Rule 408 protects settlement talks — anchor high, stay calm.");
    } else if (c.workstation === 'trial-prep') {
      tips.push("Stand tall, speak slowly, and cite your Exhibit letter first!");
    } else if (c.workstation === 'sol-watcher') {
      tips.push("Deadlines don't negotiate — file before the clock runs out.");
    }

    tips.push(`Docket active: ${c.caseTitle || 'Your Case'} • Merit ${c.meritScore}%`);
    tips.push("Case Brief checked! Tap & drag me anywhere on screen. 🦉");
    tips.push("Gavel-whisk ready: whipping facts into winning order!");

    const msg = tips[this.bubbleIndex % tips.length];
    this.bubbleIndex++;
    return msg;
  }

  private showBubble(text: string, durationMs = 4200): void {
    if (!this.bubbleEl || this.isModalDodging || this.mode !== 'roaming') return;
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.add('visible');
    this.positionBubble();
    if (this.bubbleTimer !== null) window.clearTimeout(this.bubbleTimer);
    this.bubbleTimer = window.setTimeout(() => this.hideBubble(), durationMs);
  }

  private hideBubble(): void {
    if (this.bubbleEl) this.bubbleEl.classList.remove('visible');
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
  }

  private positionBubble(): void {
    if (!this.bubbleEl || !this.bubbleEl.classList.contains('visible')) return;
    const vw = window.innerWidth || 412;
    const b = this.getSafeBounds();
    const bw = Math.min(228, vw - 24);
    this.bubbleEl.style.maxWidth = `${bw}px`;
    const bh = this.bubbleEl.offsetHeight || 48;

    let bx = this.x - bw * 0.5;
    bx = clamp(bx, 12, vw - bw - 12);

    let by = this.y - 54 - bh;
    if (by < b.top + 8) {
      by = Math.min(b.bottom - bh - 8, this.y + 42);
    }
    this.bubbleEl.style.transform = `translate3d(${Math.round(bx)}px, ${Math.round(by)}px, 0)`;
  }

  private spawnSparkles(cx: number, cy: number, count: number): void {
    const p = getPalette(this.contextSnapshot.theme);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 64;
      this.sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 22,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        size: 1.8 + Math.random() * 2.4,
        color: i % 2 === 0 ? p.sparkleA : p.sparkleB,
      });
    }
  }

  private handleDragStart(e: PointerEvent): void {
    if (this.mode !== 'roaming' || this.isModalDodging) return;
    e.stopPropagation();
    this.wakeUp();
    this.dragPointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragPrevX = e.clientX;
    this.dragPrevY = e.clientY;
    this.dragOffsetX = this.x - e.clientX;
    this.dragOffsetY = this.y - e.clientY;
    this.dragMoved = false;
    try {
      this.actorEl?.setPointerCapture(e.pointerId);
    } catch (_) {}
  }

  private handleDragMove(e: PointerEvent): void {
    if (!this.dragMoved && Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
      this.dragMoved = true;
      this.state = 'drag';
      this.hideBubble();
    }
    if (!this.dragMoved) return;
    const vw = window.innerWidth || 412;
    const vh = window.innerHeight || 915;
    this.x = clamp(e.clientX + this.dragOffsetX, 24, vw - 24);
    this.y = clamp(e.clientY + this.dragOffsetY, 54, vh - 56);
    const vx = e.clientX - this.dragPrevX;
    this.turnBend = clamp(vx * 0.04, -0.5, 0.5);
    this.dragPrevX = e.clientX;
    this.dragPrevY = e.clientY;
    this.applyActorTransform();
  }

  private handleDragEnd(e: PointerEvent): void {
    try {
      this.actorEl?.releasePointerCapture(e.pointerId);
    } catch (_) {}
    this.dragPointerId = null;
    if (!this.dragMoved) {
      // Tap interaction: expressive gavel-whisk strike + wink + contextual speech bubble
      this.celebrate();
      return;
    }
    this.lastActivityMs = Date.now();
    const b = this.getSafeBounds();
    const dBottom = Math.abs(b.bottom - EDGE_INSET - this.y);
    const dTop = Math.abs(this.y - (b.top + EDGE_INSET));
    const dLeft = Math.abs(this.x - (b.left + EDGE_INSET));
    const dRight = Math.abs(b.right - EDGE_INSET - this.x);
    const minD = Math.min(dBottom, dTop, dLeft, dRight);

    if (this.roamArea === 'edges' || minD < 64) {
      let edge: RimEdge = 'bottom';
      if (minD === dTop) edge = 'top';
      else if (minD === dLeft) edge = 'left';
      else if (minD === dRight) edge = 'right';
      this.returnToEdge(edge);
      this.flightOnComplete = 'perch';
    } else {
      const spot = this.findSafePageSpot(this.x, this.y);
      this.targetX = spot.x;
      this.targetY = spot.y;
      this.state = 'settle_page';
      this.stateTimer = 0.45;
    }
  }

  private applyActorTransform(): void {
    if (!this.actorEl) return;
    this.actorEl.style.transform = `translate3d(${(this.x - HALF_CANVAS).toFixed(2)}px, ${(this.y - HALF_CANVAS).toFixed(2)}px, 0)`;
    if (this.bubbleEl && this.bubbleEl.classList.contains('visible')) {
      this.positionBubble();
    }
  }

  private scheduleFrame(): void {
    if (this.destroyed || this.animFrame !== null) return;
    this.animFrame = requestAnimationFrame((ts) => {
      this.animFrame = null;
      this.tick(ts);
    });
  }

  private tick(ts: number): void {
    if (this.destroyed || document.hidden || this.mode !== 'roaming') return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clamp(rawDt, 0.001, 0.05);
    this.elapsed += dt;

    // Sleep mode runs lightly without burning battery
    if (this.state !== 'sleep' && this.state !== 'drag' && Date.now() - this.lastActivityMs > SLEEP_IDLE_MS) {
      this.state = 'sleep';
      this.hideBubble();
    }

    // Smooth micro-expressions
    this.toqueBob = Math.sin(this.elapsed * 2.1 + 0.5) * 0.45;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= 1.8) {
        this.blinkProgress = 0;
        this.blinkTimer = 3.0 + Math.random() * 4.0;
      }
    }
    this.winkTimer -= dt;
    if (this.winkTimer <= 0) {
      this.winkActive = 1.0;
      this.winkTimer = 4.5 + Math.random() * 3.8;
    } else if (this.state !== 'celebrate') {
      this.winkActive = Math.max(0, this.winkActive - dt * 1.45);
    }

    if (this.gavelStrike > 0 && this.state !== 'celebrate') {
      this.gavelStrike = Math.max(0, this.gavelStrike - dt * 2.8);
    }
    if (this.state === 'perch' || this.state === 'page_perch') {
      if (Math.random() < dt * 0.45) {
        this.targetHeadTilt = (Math.random() - 0.5) * 0.36; // ±10.3° expressive tilt
      }
      this.briefPeek = lerp(this.briefPeek, Math.sin(this.elapsed * 0.9) > 0.72 ? 0.85 : 0, dt * 3.0);
    } else {
      this.targetHeadTilt = 0;
      this.briefPeek = lerp(this.briefPeek, 0, dt * 4.0);
    }
    this.headTilt = lerp(this.headTilt, this.targetHeadTilt, dt * 3.2);

    this.updateMotion(dt);
    this.updateParticles(dt);
    this.applyActorTransform();
    this.render();

    this.scheduleFrame();
  }

  private updateMotion(dt: number): void {
    const b = this.getSafeBounds();
    const minRimX = b.left + CORNER_RADIUS;
    const maxRimX = Math.max(minRimX + 20, b.right - CORNER_RADIUS);
    const minRimY = b.top + CORNER_RADIUS;
    const maxRimY = Math.max(minRimY + 20, b.bottom - CORNER_RADIUS);

    switch (this.state) {
      case 'sleep': {
        this.sleepBlend = lerp(this.sleepBlend, 1, dt * 2.2);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 5);
        this.zSpawnTimer -= dt;
        if (this.zSpawnTimer <= 0) {
          this.zSpawnTimer = 1.05;
          this.zGlyphs.push({
            x: 10 + Math.random() * 6,
            y: -18,
            vy: -16 - Math.random() * 8,
            life: 0,
            maxLife: 1.9,
            size: 8.5 + Math.random() * 4.5,
            char: this.zGlyphs.length % 2 === 0 ? 'z' : 'Z',
          });
        }
        break;
      }

      case 'perch': {
        this.sleepBlend = lerp(this.sleepBlend, 0, dt * 6);
        this.surfaceBlend = lerp(this.surfaceBlend, 0, dt * 5);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 6);
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.edge), dt * 6);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          const roll = Math.random();
          if (this.roamArea === 'all' && roll < 0.36) {
            this.flutterToPage();
          } else if (roll < 0.56) {
            this.yawFromDir = this.dir;
            this.yawToDir = this.dir === 1 ? -1 : 1;
            this.yawProgress = 0;
            this.state = 'yaw_turn';
          } else {
            this.state = 'patrol';
            this.stateTimer = 4.2 + Math.random() * 4.0;
          }
        }
        break;
      }

      case 'patrol': {
        this.surfaceBlend = lerp(this.surfaceBlend, 0, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 6);
        const speed = 52;
        this.stridePhase += dt * 7.8;
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.edge), dt * 7);
        this.heading = getEdgeHeading(this.edge, this.dir);
        this.stateTimer -= dt;

        // Walk along active rim
        if (this.edge === 'bottom') {
          this.x += this.dir * speed * dt;
          this.y = b.bottom - EDGE_INSET;
          if ((this.dir > 0 && this.x >= maxRimX) || (this.dir < 0 && this.x <= minRimX)) {
            this.startCornerTurn(b);
          }
        } else if (this.edge === 'right') {
          this.y -= this.dir * speed * dt;
          this.x = b.right - EDGE_INSET;
          if ((this.dir > 0 && this.y <= minRimY) || (this.dir < 0 && this.y >= maxRimY)) {
            this.startCornerTurn(b);
          }
        } else if (this.edge === 'top') {
          this.x -= this.dir * speed * dt;
          this.y = b.top + EDGE_INSET;
          if ((this.dir > 0 && this.x <= minRimX) || (this.dir < 0 && this.x >= maxRimX)) {
            this.startCornerTurn(b);
          }
        } else {
          this.y += this.dir * speed * dt;
          this.x = b.left + EDGE_INSET;
          if ((this.dir > 0 && this.y >= maxRimY) || (this.dir < 0 && this.y <= minRimY)) {
            this.startCornerTurn(b);
          }
        }

        if (this.state === 'patrol' && this.stateTimer <= 0) {
          this.state = 'perch';
          this.stateTimer = 3.2 + Math.random() * 2.8;
        }
        break;
      }

      case 'corner_turn': {
        this.cornerProgress += dt * 2.1;
        this.stridePhase += dt * 8.4;
        const t = smoothstep(this.cornerProgress);
        const a = lerpAngle(this.cornerStartA, this.cornerEndA, t);
        const r = Math.max(4, CORNER_RADIUS - EDGE_INSET);
        this.x = this.cornerCx + Math.cos(a) * r;
        this.y = this.cornerCy + Math.sin(a) * r;
        this.visualAngle = lerpAngle(getEdgeAngle(this.cornerStartEdge), getEdgeAngle(this.cornerEndEdge), t);
        if (this.cornerProgress >= 1) {
          this.edge = this.cornerEndEdge;
          this.visualAngle = getEdgeAngle(this.edge);
          this.state = 'patrol';
          this.stateTimer = 3.5 + Math.random() * 3.0;
        }
        break;
      }

      case 'yaw_turn': {
        this.yawProgress += dt * 2.4;
        if (this.yawProgress >= 0.5 && this.dir !== this.yawToDir) {
          this.dir = this.yawToDir;
        }
        if (this.yawProgress >= 1) {
          this.yawProgress = 0;
          this.state = 'patrol';
          this.stateTimer = 3.8 + Math.random() * 3.0;
        }
        break;
      }

      case 'flutter_to_page': {
        this.flightProgress += dt / this.flightDuration;
        const t = smoothstep(this.flightProgress);
        const inv = 1 - t;
        const px = inv * inv * this.flightStartX + 2 * inv * t * this.flightCtrlX + t * t * this.flightEndX;
        const py = inv * inv * this.flightStartY + 2 * inv * t * this.flightCtrlY + t * t * this.flightEndY;
        const dx = px - this.x;
        const dy = py - this.y;
        if (Math.hypot(dx, dy) > 0.3) {
          this.heading = lerpAngle(this.heading, Math.atan2(dy, dx), dt * 9);
        }
        this.x = px;
        this.y = py;
        this.surfaceBlend = t;
        this.flightBlend = Math.sin(clamp(this.flightProgress, 0, 1) * Math.PI);
        this.wingPhase += dt * 22;
        if (Math.random() < dt * 10) {
          this.spawnSparkles(this.x, this.y + 8, 1);
        }
        if (this.flightProgress >= 1) {
          this.surfaceBlend = 1;
          this.flightBlend = 0;
          this.x = this.flightEndX;
          this.y = this.flightEndY;
          if (this.flightOnComplete === 'page_crawl') {
            this.crawlOnPage();
          } else {
            this.state = 'page_perch';
            this.stateTimer = 3.4 + Math.random() * 2.5;
          }
        }
        break;
      }

      case 'flutter_to_edge': {
        this.flightProgress += dt / this.flightDuration;
        const t = smoothstep(this.flightProgress);
        const inv = 1 - t;
        const px = inv * inv * this.flightStartX + 2 * inv * t * this.flightCtrlX + t * t * this.flightEndX;
        const py = inv * inv * this.flightStartY + 2 * inv * t * this.flightCtrlY + t * t * this.flightEndY;
        this.x = px;
        this.y = py;
        this.surfaceBlend = 1 - t;
        this.flightBlend = Math.sin(clamp(this.flightProgress, 0, 1) * Math.PI);
        this.wingPhase += dt * 22;
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.flightGoalEdge), t);
        if (this.flightProgress >= 1) {
          this.edge = this.flightGoalEdge;
          this.surfaceBlend = 0;
          this.flightBlend = 0;
          this.x = this.flightEndX;
          this.y = this.flightEndY;
          this.visualAngle = getEdgeAngle(this.edge);
          this.state = this.flightOnComplete === 'patrol' ? 'patrol' : 'perch';
          this.stateTimer = 3.0 + Math.random() * 2.5;
        }
        break;
      }

      case 'page_crawl': {
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0.14, dt * 4);
        this.wingPhase += dt * 8;
        this.stridePhase += dt * 7.2;

        // Soft keep-out steering around Scales of Justice & Law Tome
        let gx = this.targetX - this.x;
        let gy = this.targetY - this.y;
        const keepOuts = this.getKeepOutRects();
        for (const r of keepOuts) {
          const cx = (r.left + r.right) * 0.5;
          const cy = (r.top + r.bottom) * 0.5;
          const pad = 42;
          if (this.x > r.left - pad && this.x < r.right + pad && this.y > r.top - pad && this.y < r.bottom + pad) {
            const rx = this.x - cx;
            const ry = this.y - cy;
            const len = Math.max(1, Math.hypot(rx, ry));
            gx += (rx / len) * 95;
            gy += (ry / len) * 95;
          }
        }

        const dist = Math.hypot(this.targetX - this.x, this.targetY - this.y);
        const gLen = Math.max(1, Math.hypot(gx, gy));
        const desiredHeading = Math.atan2(gy, gx);
        const turnDiff = normalizeAngle(desiredHeading - this.heading);
        this.heading = lerpAngle(this.heading, desiredHeading, dt * 5.2);
        this.turnBend = lerp(this.turnBend, clamp(turnDiff, -0.55, 0.55), dt * 6);

        const spd = 46;
        this.x = clamp(this.x + (gx / gLen) * spd * dt, b.left + 44, b.right - 44);
        this.y = clamp(this.y + (gy / gLen) * spd * dt, b.top + 50, b.bottom - 50);
        this.stateTimer -= dt;

        if (dist < 16 || this.stateTimer <= 0) {
          this.state = 'page_perch';
          this.stateTimer = 3.2 + Math.random() * 2.5;
        }
        break;
      }

      case 'page_perch': {
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 6);
        this.turnBend = lerp(this.turnBend, 0, dt * 5);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (this.roamArea === 'edges') {
            this.returnToEdge();
            break;
          }
          const roll = Math.random();
          if (roll < 0.48) {
            this.crawlOnPage();
          } else if (roll < 0.78) {
            this.returnToEdge();
          } else {
            this.flutterToPage();
          }
        }
        break;
      }

      case 'celebrate': {
        this.flightBlend = lerp(this.flightBlend, 0.55, dt * 8);
        this.wingPhase += dt * 18;
        this.stateTimer -= dt;
        // Rhythmic golden gavel-whisk double strike!
        const p = 1 - clamp(this.stateTimer / 2.35, 0, 1);
        this.gavelStrike = Math.max(0, Math.sin(p * Math.PI * 4)) * (1 - p * 0.45);
        this.winkActive = 1.0;
        if (this.stateTimer <= 0) {
          this.gavelStrike = 0;
          this.flightBlend = 0;
          this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
          this.stateTimer = 3.0;
        }
        break;
      }

      case 'drag': {
        this.flightBlend = lerp(this.flightBlend, 1.0, dt * 10);
        this.wingPhase += dt * 24;
        this.visualAngle = lerpAngle(this.visualAngle, this.turnBend * 0.28, dt * 8);
        break;
      }

      case 'settle_page': {
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 8);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 7);
        this.x = lerp(this.x, this.targetX, dt * 9);
        this.y = lerp(this.y, this.targetY, dt * 9);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.spawnSparkles(this.x, this.y + 16, 4);
          this.state = 'page_perch';
          this.stateTimer = 3.2;
        }
        break;
      }

      default:
        this.state = 'perch';
        this.stateTimer = 3.0;
    }
  }

  private startCornerTurn(b: { left: number; right: number; top: number; bottom: number }): void {
    const nextEdge = getNextEdgeForCorner(this.edge, this.dir);
    this.cornerStartEdge = this.edge;
    this.cornerEndEdge = nextEdge;
    this.cornerProgress = 0;

    if (this.edge === 'bottom' && nextEdge === 'right') {
      this.cornerCx = b.right - CORNER_RADIUS;
      this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI / 2;
      this.cornerEndA = 0;
    } else if (this.edge === 'right' && nextEdge === 'top') {
      this.cornerCx = b.right - CORNER_RADIUS;
      this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = 0;
      this.cornerEndA = -Math.PI / 2;
    } else if (this.edge === 'top' && nextEdge === 'left') {
      this.cornerCx = b.left + CORNER_RADIUS;
      this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = -Math.PI / 2;
      this.cornerEndA = Math.PI;
    } else if (this.edge === 'left' && nextEdge === 'bottom') {
      this.cornerCx = b.left + CORNER_RADIUS;
      this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI;
      this.cornerEndA = Math.PI / 2;
    } else if (this.edge === 'bottom' && nextEdge === 'left') {
      this.cornerCx = b.left + CORNER_RADIUS;
      this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI / 2;
      this.cornerEndA = Math.PI;
    } else if (this.edge === 'left' && nextEdge === 'top') {
      this.cornerCx = b.left + CORNER_RADIUS;
      this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = Math.PI;
      this.cornerEndA = -Math.PI / 2;
    } else if (this.edge === 'top' && nextEdge === 'right') {
      this.cornerCx = b.right - CORNER_RADIUS;
      this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = -Math.PI / 2;
      this.cornerEndA = 0;
    } else {
      this.cornerCx = b.right - CORNER_RADIUS;
      this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = 0;
      this.cornerEndA = Math.PI / 2;
    }

    this.state = 'corner_turn';
  }

  private updateParticles(dt: number): void {
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 65 * dt;
      if (s.life >= s.maxLife) this.sparkles.splice(i, 1);
    }

    for (let i = this.zGlyphs.length - 1; i >= 0; i--) {
      const z = this.zGlyphs[i];
      z.life += dt;
      z.y += z.vy * dt;
      z.x += Math.sin(z.life * 3.5) * 8 * dt;
      if (z.life >= z.maxLife) this.zGlyphs.splice(i, 1);
    }
  }

  private render(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    const p = getPalette(this.contextSnapshot.theme);
    const breath = Math.sin(this.elapsed * 2.3);
    const blinkAmt = this.blinkProgress > 0 ? Math.sin(clamp(this.blinkProgress, 0, 1) * Math.PI) : 0;
    const winkAmt = clamp(Math.max(this.winkActive, this.restingWink), 0, 1);
    const lookX = clamp((this.cursorX - this.x) / 180, -1, 1);
    const lookY = clamp((this.cursorY - this.y) / 180, -1, 1);

    // Contact shadow detached & shrunk smoothly when flying!
    ctx.save();
    ctx.translate(HALF_CANVAS, HALF_CANVAS);
    const hopLift = this.state === 'celebrate' ? Math.sin(clamp((2.35 - this.stateTimer) * 5.3, 0, Math.PI * 2)) * -7 : 0;
    const shadowScale = clamp(1 - this.flightBlend * 0.42 + hopLift * 0.015, 0.45, 1.1);
    const shadowOffsetY = 25.5 + this.flightBlend * 9.5;
    if (this.surfaceBlend > 0.1 || this.edge === 'bottom' || this.flightBlend > 0.1) {
      ctx.fillStyle = p.shadowColor;
      ctx.globalAlpha = 0.72 * (1 - this.flightBlend * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, shadowOffsetY, 18.5 * shadowScale, 4.6 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Main owl actor transform
    ctx.save();
    ctx.translate(HALF_CANVAS, HALF_CANVAS + hopLift);

    // Subtle yaw squash when executing 3D turnarounds
    let yawScaleX = 1;
    let yawLift = 0;
    if (this.state === 'yaw_turn') {
      const a = this.yawProgress * Math.PI;
      yawScaleX = Math.max(0.28, Math.abs(Math.cos(a)));
      yawLift = -Math.sin(a) * 6;
    }
    ctx.translate(0, yawLift);

    const drawSide = this.state === 'patrol' || this.state === 'corner_turn' || (this.state === 'yaw_turn' && Math.abs(this.yawProgress - 0.5) > 0.18);
    const drawTopDown = this.state === 'page_crawl' && this.surfaceBlend > 0.45;

    if (drawTopDown) {
      ctx.rotate(this.heading + Math.PI / 2);
      drawOwlTopDownLocal(ctx, {
        p,
        breath,
        stridePhase: this.stridePhase,
        wingPhase: this.wingPhase,
        flightBlend: this.flightBlend,
        turnBend: this.turnBend,
      });
    } else if (drawSide) {
      ctx.rotate(this.visualAngle);
      ctx.scale(yawScaleX, 1);
      drawOwlSideLocal(ctx, {
        p,
        breath,
        stridePhase: this.stridePhase,
        toqueBob: this.toqueBob,
        headTilt: this.headTilt,
        blink: blinkAmt,
        flightBlend: this.flightBlend,
        wingPhase: this.wingPhase,
        facingDir: this.dir,
      });
    } else {
      // Iconic 3/4 front view for perch, page_perch, flutter glides, celebrate, drag, sleep, yaw midpoint!
      if (this.surfaceBlend < 0.4 && this.state !== 'drag') {
        ctx.rotate(this.visualAngle);
      } else {
        ctx.rotate(this.turnBend * 0.25);
      }
      ctx.scale(yawScaleX, 1);
      drawOwlFront3Quarter(ctx, {
        p,
        time: this.elapsed,
        breath,
        headTilt: this.headTilt,
        toqueBob: this.toqueBob,
        lookX,
        lookY,
        rightBlink: blinkAmt,
        winkAmount: winkAmt,
        sleepBlend: this.sleepBlend,
        flightBlend: this.flightBlend,
        wingPhase: this.wingPhase,
        gavelStrike: this.gavelStrike,
        briefPeek: this.briefPeek,
        footStride: this.stridePhase,
        yawSkew: this.dir * 0.25,
        showProps: true,
        scale: 0.94,
      });
    }
    ctx.restore();

    // Upright screen-space golden sparkles (celebrate / flutter)
    for (const s of this.sparkles) {
      const alpha = 1 - s.life / s.maxLife;
      const sx = HALF_CANVAS + (s.x - this.x);
      const sy = HALF_CANVAS + (s.y - this.y);
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = s.color;
      ctx.translate(sx, sy);
      ctx.rotate(s.life * 6);
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.35, -s.size * 0.35);
      ctx.lineTo(s.size, 0);
      ctx.lineTo(s.size * 0.35, s.size * 0.35);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.35, s.size * 0.35);
      ctx.lineTo(-s.size, 0);
      ctx.lineTo(-s.size * 0.35, -s.size * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Upright screen-space golden sleep "z Z" glyphs
    if (this.zGlyphs.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const z of this.zGlyphs) {
        const a = easeOutCubic(1 - z.life / z.maxLife);
        ctx.globalAlpha = clamp(a * 1.15, 0, 1);
        ctx.font = `700 ${(z.size + 1.8).toFixed(1)}px Georgia, serif`;
        ctx.fillStyle = p.goldBright;
        ctx.strokeStyle = p.coatSeam;
        ctx.lineWidth = 1.8;
        ctx.lineJoin = 'round';
        ctx.strokeText(z.char, HALF_CANVAS + z.x, HALF_CANVAS + z.y);
        ctx.fillText(z.char, HALF_CANVAS + z.x, HALF_CANVAS + z.y);
      }
      ctx.restore();
    }
  }
}

export const owlEngine = new SueChefOwlEngine();
