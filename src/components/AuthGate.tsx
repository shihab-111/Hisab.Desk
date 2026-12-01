import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Building2, CloudOff, FileSpreadsheet, Snowflake, Wallet } from 'lucide-react';
import { useAppData } from '../contexts/FirebaseContext';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageToggle } from './LanguageToggle';
import { PWAInstallButton } from './PWAInstallButton';

interface CloudItem {
  x: number;
  yRatio: number;
  scale: number;
  speed: number;
  alpha: number;
}

interface PeakSnowPlume {
  xRatio: number;
  yRatio: number;
  phase: number;
  length: number;
}

interface SnowflakeItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  rot: number;
  vRot: number;
  wobble: number;
  isStar: boolean;
}

interface IceShardItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  rot: number;
  vRot: number;
  wobble: number;
  variant: number;
}

interface SparkleItem {
  x: number;
  yRatio: number;
  phase: number;
  size: number;
}

interface SnowPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

function drawRoundedCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const grad = ctx.createLinearGradient(0, -24, 0, 18);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#dbeafe');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-48, 12);
  ctx.arc(-28, 2, 18, Math.PI * 0.85, Math.PI * 1.9);
  ctx.arc(-4, -10, 24, Math.PI * 1.1, Math.PI * 1.95);
  ctx.arc(24, -2, 19, Math.PI * 1.2, Math.PI * 0.15);
  ctx.arc(38, 6, 12, Math.PI * 1.4, Math.PI * 0.5);
  ctx.lineTo(-48, 12);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function createSnowDotSprite(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = 24;
  off.height = 24;
  const octx = off.getContext('2d');
  if (octx) {
    const g = octx.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.55, 'rgba(224, 242, 254, 0.78)');
    g.addColorStop(1, 'rgba(186, 230, 253, 0)');
    octx.fillStyle = g;
    octx.beginPath();
    octx.arc(12, 12, 12, 0, Math.PI * 2);
    octx.fill();
  }
  return off;
}

function drawVectorSnowflake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  alpha: number,
  isStar: boolean,
  snowSprite: HTMLCanvasElement
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (!isStar) {
    const d = size * 2;
    ctx.drawImage(snowSprite, x - size, y - size, d, d);
    ctx.restore();
    return;
  }

  ctx.translate(x, y);
  ctx.rotate(rot);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = Math.max(1.1, size * 0.13);
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -size);
    // Tiny crystal branches
    ctx.moveTo(0, -size * 0.56);
    ctx.lineTo(-size * 0.24, -size * 0.78);
    ctx.moveTo(0, -size * 0.56);
    ctx.lineTo(size * 0.24, -size * 0.78);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnimatedIceCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  alpha: number,
  variant: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  const r = size * 0.55;
  ctx.beginPath();
  if (variant === 0) {
    // Elongated diamond ice shard
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.65, -r * 0.1);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.65, r * 0.1);
  } else if (variant === 1) {
    // Hexagonal glacier gem
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * r * (i % 2 === 0 ? 1 : 0.85);
      const py = Math.sin(a) * r * (i % 2 === 0 ? 1 : 0.85);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  } else {
    // Crisp triangular ice prism
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.88, r * 0.45);
    ctx.lineTo(-r * 0.25, r * 0.95);
    ctx.lineTo(-r * 0.82, -r * 0.15);
  }
  ctx.closePath();

  ctx.fillStyle = 'rgba(186, 230, 253, 0.84)';
  ctx.fill();

  // Inner facet highlight
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.lineTo(r * 0.35, 0);
  ctx.lineTo(0, r * 0.65);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws an illustrated, lively animated polar bear with articulated front & rear legs,
 * bobbing head, blinking eyes, wagging tail, and fluttering icy-blue scarf.
 */
function drawCartoonPolarBear(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  stridePhase: number,
  time: number,
  facingLeft: boolean,
  opacity: number,
  withScarf: boolean
) {
  ctx.save();
  ctx.globalAlpha = opacity;

  // Soft icy snow shadow beneath bear
  const shadowGrad = ctx.createRadialGradient(x, groundY + 2, 4 * scale, x, groundY + 2, 44 * scale);
  shadowGrad.addColorStop(0, 'rgba(56, 118, 175, 0.28)');
  shadowGrad.addColorStop(1, 'rgba(56, 118, 175, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 44 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, groundY);
  ctx.scale(facingLeft ? -scale : scale, scale);

  const bobY = -Math.abs(Math.sin(stridePhase)) * 3.2;
  const bodyTilt = Math.cos(stridePhase) * 0.025;

  // Helper to draw an articulated polar bear leg
  const drawLeg = (
    hipX: number,
    hipY: number,
    angle: number,
    furColor: string,
    shadeColor: string
  ) => {
    ctx.save();
    ctx.translate(hipX, hipY + bobY * 0.55);
    ctx.rotate(angle);

    // Leg pillar
    ctx.fillStyle = furColor;
    ctx.beginPath();
    ctx.roundRect(-8, 0, 16, 25, [7, 7, 6, 6]);
    ctx.fill();

    // Inner leg shadow
    ctx.fillStyle = shadeColor;
    ctx.beginPath();
    ctx.roundRect(-6, 13, 12, 11, 5);
    ctx.fill();

    // Rounded paw pad stepping forward
    ctx.fillStyle = furColor;
    ctx.beginPath();
    ctx.ellipse(3, 24, 9.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const legA = Math.sin(stridePhase) * 0.38;
  const legB = Math.sin(stridePhase + Math.PI) * 0.38;
  const legC = Math.sin(stridePhase + 0.55) * 0.36;
  const legD = Math.sin(stridePhase + Math.PI + 0.55) * 0.36;

  // 1. Far-side legs (cooler shaded white-blue)
  drawLeg(-22, -23, legB, '#d9efff', '#bae0fd');
  drawLeg(18, -22, legD, '#d9efff', '#bae0fd');

  // 2. Main torso + wagging tail
  ctx.save();
  ctx.translate(0, -34 + bobY);
  ctx.rotate(bodyTilt);

  // Cute wagging puff tail
  const tailWag = Math.sin(time * 5.2) * 0.28;
  ctx.save();
  ctx.translate(-35, -3);
  ctx.rotate(tailWag);
  ctx.fillStyle = '#f0f9ff';
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Plump torso body
  const bodyGrad = ctx.createLinearGradient(0, -22, 0, 20);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.7, '#f0f9ff');
  bodyGrad.addColorStop(1, '#dbeafe');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 35, 20.5, -0.04, 0, Math.PI * 2);
  ctx.fill();

  // Subtle icy outline on torso
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Soft belly highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.ellipse(2, -7, 24, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Neck & Animated Head
  const headNod = Math.sin(stridePhase * 2) * 0.045;
  ctx.save();
  ctx.translate(29, -8);
  ctx.rotate(headNod);

  // Far ear
  const earWiggle = Math.sin(time * 3.8 + stridePhase) * 0.08;
  ctx.save();
  ctx.translate(-2, -13);
  ctx.rotate(earWiggle);
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head dome
  const headGrad = ctx.createLinearGradient(0, -15, 0, 14);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(3, 0, 16, 13.5, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Snout
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(17, 3, 9.5, 6.8, 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Near ear
  ctx.save();
  ctx.translate(-6, -11);
  ctx.rotate(-earWiggle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#bae6fd';
  ctx.beginPath();
  ctx.arc(0.5, 0.5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Cute dark nose
  ctx.fillStyle = '#0f2942';
  ctx.beginPath();
  ctx.ellipse(24.5, 1.5, 3.2, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.beginPath();
  ctx.arc(23.8, 0.8, 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Gentle smile
  ctx.strokeStyle = '#33587a';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(19.5, 5.2, 3.2, 0.15, Math.PI * 0.72);
  ctx.stroke();

  // Rosy Arctic cheek
  ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
  ctx.beginPath();
  ctx.ellipse(10.5, 4.5, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated blinking eye
  const blinkCycle = (time * 0.75 + (withScarf ? 0 : 1.8)) % 4.5;
  const isBlinking = blinkCycle > 4.32;
  if (isBlinking) {
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -2.5);
    ctx.lineTo(12.2, -2.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0f2942';
    ctx.beginPath();
    ctx.arc(10, -2.8, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10.7, -3.5, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end head

  // 4. Fluttering animated icy-blue scarf on mother bear (or sky ribbon on cub)
  if (withScarf) {
    const flutter1 = Math.sin(time * 6.5) * 4.2;
    const flutter2 = Math.cos(time * 5.8) * 3.5;

    // Trailing scarf tail
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.moveTo(21, -5);
    ctx.quadraticCurveTo(6, -9 + flutter1 * 0.4, -7, -4 + flutter1);
    ctx.lineTo(-9, 3 + flutter2);
    ctx.quadraticCurveTo(6, -1 + flutter1 * 0.4, 21, 1);
    ctx.closePath();
    ctx.fill();

    // Scarf collar wrap
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(23, -4, 7.5, 11.5, 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore(); // end torso

  // 5. Near-side legs (bright snowy white)
  drawLeg(-15, -22, legA, '#ffffff', '#e0f2fe');
  drawLeg(23, -21, legC, '#ffffff', '#e0f2fe');

  ctx.restore();
}

/**
 * Draws an animated cute Arctic penguin standing in the snow, waving hello
 * with its flipper/hand and showing a crisp floating "Hi!" speech bubble.
 */
function drawWavingPenguin(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  scale: number,
  time: number,
  reducedMotion: boolean,
  greetingText: string
) {
  ctx.save();

  // Soft snow shadow beneath feet
  const shadowGrad = ctx.createRadialGradient(x, groundY + 2, 2 * scale, x, groundY + 2, 24 * scale);
  shadowGrad.addColorStop(0, 'rgba(56, 118, 175, 0.28)');
  shadowGrad.addColorStop(1, 'rgba(56, 118, 175, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, 24 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, groundY);
  ctx.scale(scale, scale);

  const bounceY = reducedMotion ? 0 : -Math.abs(Math.sin(time * 3.1)) * 2.4;
  const tilt = reducedMotion ? 0 : Math.sin(time * 3.1) * 0.035;

  // Orange webbed feet grounded on snow
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.ellipse(-9, 0, 7.5, 3.6, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(9, 0, 7.5, 3.6, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -28 + bounceY);
  ctx.rotate(tilt);

  // Right resting flipper (viewer's right, tucked gently)
  ctx.save();
  ctx.translate(18, -4);
  ctx.rotate(-0.22 + (reducedMotion ? 0 : Math.sin(time * 3.1) * 0.08));
  ctx.fillStyle = '#0f2942';
  ctx.beginPath();
  ctx.ellipse(3, 10, 5.5, 13, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Waving left flipper / hand raised outward & up to greet!
  const waveAngle = reducedMotion ? 2.35 : 2.35 + Math.sin(time * 7.5) * 0.38;
  ctx.save();
  ctx.translate(-16, -6);
  ctx.rotate(waveAngle);
  ctx.fillStyle = '#0f2942';
  ctx.beginPath();
  ctx.ellipse(0, 11, 5.6, 13.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33587a';
  ctx.beginPath();
  ctx.ellipse(-0.8, 13, 2.3, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Plump dark-navy penguin body
  const coatGrad = ctx.createLinearGradient(0, -28, 0, 26);
  coatGrad.addColorStop(0, '#1e3a5f');
  coatGrad.addColorStop(1, '#0f2540');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.ellipse(0, 2, 21, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head dome
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.arc(0, -18, 16, 0, Math.PI * 2);
  ctx.fill();

  // Snowy white belly + face heart-mask
  const bellyGrad = ctx.createLinearGradient(0, -14, 0, 24);
  bellyGrad.addColorStop(0, '#ffffff');
  bellyGrad.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 5, 14.5, 19.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-5, -17, 6.8, 0, Math.PI * 2);
  ctx.arc(5, -17, 6.8, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering sky-blue scarf
  const scarfFlutter = reducedMotion ? 0 : Math.sin(time * 6) * 2.5;
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.moveTo(8, -6);
  ctx.quadraticCurveTo(18, -5 + scarfFlutter * 0.5, 22, 4 + scarfFlutter);
  ctx.lineTo(15, 7 + scarfFlutter);
  ctx.quadraticCurveTo(12, 0, 5, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(-14, -8, 28, 6.5, 3.2);
  ctx.fill();

  // Animated blinking eyes
  const blink = !reducedMotion && (time * 0.8 + 1.1) % 4.2 > 4.02;
  if (blink) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.5, -19);
    ctx.lineTo(-3.5, -19);
    ctx.moveTo(3.5, -19);
    ctx.lineTo(7.5, -19);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-5.5, -19, 2.2, 0, Math.PI * 2);
    ctx.arc(5.5, -19, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.8, -19.7, 0.8, 0, Math.PI * 2);
    ctx.arc(6.2, -19.7, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rosy cheeks
  ctx.fillStyle = 'rgba(251, 146, 60, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-9.5, -15, 2.8, 1.8, 0, 0, Math.PI * 2);
  ctx.ellipse(9.5, -15, 2.8, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute smiling orange beak
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(-4, -15.5);
  ctx.lineTo(4, -15.5);
  ctx.lineTo(0, -10.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore(); // end penguin body

  // Animated "Hi!" Speech Bubble floating above/left of penguin
  const bubbleY = -74 + (reducedMotion ? 0 : Math.sin(time * 3.0) * 3.2);
  const bubbleX = -20;
  const bubbleScale = reducedMotion ? 1 : 1 + Math.sin(time * 3.0) * 0.04;

  ctx.save();
  ctx.translate(bubbleX, bubbleY);
  ctx.scale(bubbleScale, bubbleScale);

  // Soft bubble shadow
  ctx.shadowColor = 'rgba(14, 116, 144, 0.22)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;

  const bw = 54;
  const bh = 30;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.6;

  // Outline & fill rounded bubble + pointer tail seamlessly
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  ctx.beginPath();
  ctx.moveTo(6, bh / 2 - 0.5);
  ctx.lineTo(17, bh / 2 + 10);
  ctx.lineTo(17, bh / 2 - 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5.5, bh / 2 - 1.5);
  ctx.lineTo(16.8, bh / 2 + 9.4);
  ctx.lineTo(16.8, bh / 2 - 1.5);
  ctx.closePath();
  ctx.fill();

  // Greeting text inside speech bubble
  ctx.fillStyle = '#0369a1';
  ctx.font = '700 13px "Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(greetingText, 0, 1);

  ctx.restore();
  ctx.restore();
}

function AnimatedArcticSceneCanvas({ greetingText }: { greetingText: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const greetingRef = useRef(greetingText);
  greetingRef.current = greetingText;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const snowSprite = createSnowDotSprite();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const isMobileInit = width < 640;

    // Animated drifting icy clouds
    const clouds: CloudItem[] = Array.from({ length: isMobileInit ? 5 : 8 }, (_, i) => ({
      x: (width / (isMobileInit ? 5 : 8)) * i + Math.random() * 80,
      yRatio: 0.08 + (i % 3) * 0.085 + Math.random() * 0.03,
      scale: (isMobileInit ? 0.72 : 0.95) + (i % 3) * 0.25,
      speed: 14 + (i % 4) * 5,
      alpha: 0.55 + (i % 3) * 0.14,
    }));

    // Wind-blown snow plumes swirling off mountain peaks
    const peakPlumes: PeakSnowPlume[] = [
      { xRatio: 0.16, yRatio: 0.44, phase: 0.2, length: 72 },
      { xRatio: 0.48, yRatio: 0.36, phase: 1.9, length: 96 },
      { xRatio: 0.82, yRatio: 0.42, phase: 3.4, length: 84 },
    ];

    // Animated small gentle snowflakes (mix of fine dots & delicate mini 6-point crystals)
    const snowCount = isMobileInit ? 52 : 86;
    const snowflakes: SnowflakeItem[] = Array.from({ length: snowCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 16 + Math.random() * 28,
      vy: 24 + Math.random() * 36,
      size: i % 4 === 0 ? 2.8 + Math.random() * 2.5 : 1.1 + Math.random() * 1.8,
      alpha: 0.42 + Math.random() * 0.45,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 1.6,
      wobble: Math.random() * Math.PI * 2,
      isStar: i % 4 === 0,
    }));

    // Animated small rotating crystalline ice shards
    const shardCount = isMobileInit ? 10 : 18;
    const iceShards: IceShardItem[] = Array.from({ length: shardCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: 26 + Math.random() * 32,
      vy: 14 + Math.random() * 22,
      size: isMobileInit ? 6.5 + Math.random() * 6.5 : 8 + Math.random() * 8,
      alpha: 0.45 + Math.random() * 0.3,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 2.2,
      wobble: Math.random() * Math.PI * 2,
      variant: i % 3,
    }));

    // Twinkling ice sparkles along snow hills
    const sparkles: SparkleItem[] = Array.from({ length: isMobileInit ? 14 : 26 }, (_, i) => ({
      x: (i + 0.5) / (isMobileInit ? 14 : 26),
      yRatio: 0.74 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      size: 3.5 + Math.random() * 4,
    }));

    const puffs: SnowPuff[] = [];

    let momX = width * 0.22;
    let distantX = width * 0.78;
    let time = 0;
    let strideT = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const drawMountainLayer = (
      peaks: Array<{ x: number; y: number }>,
      baseY: number,
      leftColor: string,
      rightColor: string,
      glintShift: number
    ) => {
      // Main mountain silhouette
      const bodyGrad = ctx.createLinearGradient(0, baseY - height * 0.45, 0, height);
      bodyGrad.addColorStop(0, leftColor);
      bodyGrad.addColorStop(1, rightColor);
      ctx.fillStyle = bodyGrad;

      ctx.beginPath();
      ctx.moveTo(-40, height + 20);
      ctx.lineTo(-40, peaks[0].y);
      for (const p of peaks) {
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(width + 40, baseY);
      ctx.lineTo(width + 40, height + 20);
      ctx.closePath();
      ctx.fill();

      // Sunlit crystal facet shading on the right side of each peak
      for (let i = 1; i < peaks.length - 1; i += 2) {
        const prev = peaks[i - 1];
        const peak = peaks[i];
        const next = peaks[i + 1];
        if (!prev || !peak || !next) continue;
        if (peak.y >= prev.y || peak.y >= next.y) continue;

        // Animated light-catching facet on right slope
        const ridgeMidX = peak.x + (next.x - peak.x) * 0.14;
        const ridgeMidY = next.y;
        const glintAlpha = 0.22 + 0.14 * Math.sin(glintShift + i);

        ctx.fillStyle = `rgba(255, 255, 255, ${glintAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(next.x, next.y);
        ctx.lineTo(ridgeMidX, ridgeMidY);
        ctx.closePath();
        ctx.fill();

        // Crisp snowy peak cap
        const capRatio = 0.36;
        const capLx = peak.x + (prev.x - peak.x) * capRatio;
        const capLy = peak.y + (prev.y - peak.y) * capRatio;
        const capRx = peak.x + (next.x - peak.x) * capRatio;
        const capRy = peak.y + (next.y - peak.y) * capRatio;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(capRx, capRy);
        ctx.lineTo(peak.x + (capRx - capLx) * 0.12, Math.max(capLy, capRy) - 10);
        ctx.lineTo(capLx, capLy);
        ctx.closePath();
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const isMobile = width < 640;

      if (!reducedMotion) {
        time += dt;
        strideT += dt * 4.2;

        momX += (isMobile ? 36 : 48) * dt;
        distantX -= (isMobile ? 22 : 30) * dt;
        if (momX > width + 140) momX = -140;
        if (distantX < -100) distantX = width + 100;

        // Animated paw snow puffs + cold breath mist from bear snouts
        if (Math.random() < 0.22) {
          puffs.push({
            x: momX - (isMobile ? 8 : 12) + (Math.random() - 0.5) * 24,
            y: height * (isMobile ? 0.915 : 0.925),
            vx: -25 - Math.random() * 25,
            vy: -16 - Math.random() * 18,
            radius: 2.8 + Math.random() * 3.5,
            alpha: 0.55,
          });
        }
        if (Math.random() < 0.08) {
          puffs.push({
            x: momX + (isMobile ? 42 : 52),
            y: height * (isMobile ? 0.915 : 0.925) - (isMobile ? 31 : 40),
            vx: 26 + Math.random() * 18,
            vy: -16 - Math.random() * 14,
            radius: 3 + Math.random() * 3,
            alpha: 0.42,
          });
        }
      }

      // 1. Animated Light Blue Icy Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, '#bae6fd');
      skyGrad.addColorStop(0.38, '#e0f2fe');
      skyGrad.addColorStop(0.75, '#e0f2fe');
      skyGrad.addColorStop(1, '#dbeafe');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Animated Sun Glow & Shimmering Arctic Aurora Ribbons
      const sunX = width * 0.78 + Math.sin(time * 0.25) * 16;
      const sunY = height * 0.16 + Math.cos(time * 0.3) * 8;
      const sunRadius = Math.max(width, height) * 0.24;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, sunRadius);
      sunGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      sunGrad.addColorStop(0.25, 'rgba(224, 242, 254, 0.72)');
      sunGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      // Animated icy aurora wave across upper sky
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height * 0.28);
      for (let x = 0; x <= width; x += 28) {
        const y =
          height * 0.22 +
          Math.sin(x * 0.0045 + time * 0.75) * 26 +
          Math.cos(x * 0.009 - time * 0.5) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height * 0.44);
      ctx.lineTo(0, height * 0.44);
      ctx.closePath();
      const auroraGrad = ctx.createLinearGradient(0, height * 0.14, 0, height * 0.44);
      auroraGrad.addColorStop(0, 'rgba(103, 232, 249, 0.24)');
      auroraGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.16)');
      auroraGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = auroraGrad;
      ctx.fill();
      ctx.restore();

      // 3. Animated Drifting Clouds
      for (const c of clouds) {
        if (!reducedMotion) {
          c.x += c.speed * dt;
          if (c.x > width + 90) c.x = -90;
        }
        drawRoundedCloud(ctx, c.x, height * c.yRatio, c.scale, c.alpha);
      }

      // 4. Far Animated Icy Mountain Range (gentle parallax drift + breathing height)
      const farShift = Math.sin(time * 0.22) * 18;
      const farBase = height * (isMobile ? 0.68 : 0.66);
      drawMountainLayer(
        [
          { x: -30 + farShift, y: height * 0.54 },
          { x: width * 0.16 + farShift, y: height * 0.42 + Math.sin(time * 0.4) * 3 },
          { x: width * 0.31 + farShift, y: height * 0.57 },
          { x: width * 0.48 + farShift, y: height * 0.35 + Math.cos(time * 0.35) * 3.5 },
          { x: width * 0.66 + farShift, y: height * 0.55 },
          { x: width * 0.82 + farShift, y: height * 0.4 + Math.sin(time * 0.45 + 1) * 3 },
          { x: width + 40 + farShift, y: height * 0.58 },
        ],
        farBase,
        '#7dd3fc',
        '#bae6fd',
        time * 1.1
      );

      // Animated snow plumes blowing off the mountain summits
      for (const plume of peakPlumes) {
        const px = width * plume.xRatio + farShift;
        const py = height * plume.yRatio;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.lineWidth = 3.2 - k * 0.9;
          ctx.beginPath();
          ctx.moveTo(px, py + k * 4);
          const wave = Math.sin(time * 2.8 + plume.phase + k) * 9;
          ctx.quadraticCurveTo(
            px + plume.length * 0.5,
            py - 8 + wave + k * 4,
            px + plume.length,
            py + 6 - wave * 0.7 + k * 5
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Midground Animated Glacier Mountains
      const midShift = Math.sin(time * 0.3 + 1.2) * 26;
      const midBase = height * (isMobile ? 0.77 : 0.76);
      drawMountainLayer(
        [
          { x: -40 + midShift, y: height * 0.64 },
          { x: width * 0.08 + midShift, y: height * 0.54 },
          { x: width * 0.24 + midShift, y: height * 0.67 },
          { x: width * 0.39 + midShift, y: height * 0.51 },
          { x: width * 0.58 + midShift, y: height * 0.66 },
          { x: width * 0.73 + midShift, y: height * 0.5 },
          { x: width * 0.9 + midShift, y: height * 0.63 },
          { x: width + 40 + midShift, y: height * 0.68 },
        ],
        midBase,
        '#38bdf8',
        '#e0f2fe',
        time * 1.45 + 1.2
      );

      // 6. Mid-Slope Rolling Snow Hill + Distant Animated Bear
      const distHillY = height * (isMobile ? 0.78 : 0.76);
      const midHillGrad = ctx.createLinearGradient(0, distHillY - 30, 0, height);
      midHillGrad.addColorStop(0, '#e0f2fe');
      midHillGrad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = midHillGrad;
      ctx.beginPath();
      ctx.moveTo(0, distHillY + 14);
      for (let x = 0; x <= width; x += 24) {
        const y = distHillY + Math.sin(x * 0.005 + time * 0.28) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Distant walking bear riding smoothly along the midground snow slope
      const distScale = isMobile ? 0.52 : 0.68;
      const distGroundY =
        distHillY + Math.sin(distantX * 0.005 + time * 0.28) * 10 + 4;
      drawCartoonPolarBear(
        ctx,
        distantX,
        distGroundY,
        distScale,
        strideT * 0.85 + 1.2,
        time,
        true,
        0.88,
        false
      );

      // 7. Foreground Animated Snowy Ridge
      const fgHillY = height * (isMobile ? 0.905 : 0.915);
      const fgGrad = ctx.createLinearGradient(0, fgHillY - 20, 0, height);
      fgGrad.addColorStop(0, '#ffffff');
      fgGrad.addColorStop(0.65, '#f0f9ff');
      fgGrad.addColorStop(1, '#dbeafe');
      ctx.fillStyle = fgGrad;
      ctx.beginPath();
      ctx.moveTo(0, fgHillY);
      for (let x = 0; x <= width; x += 20) {
        const y = fgHillY + Math.sin(x * 0.0045 - time * 0.35 + 1) * 9;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Soft cyan snow-crust rim highlight
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 20) {
        const y = fgHillY + Math.sin(x * 0.0045 - time * 0.35 + 1) * 9;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 8. Twinkling Snow Sparkles on the ice hills
      for (const sp of sparkles) {
        const twinkle = Math.max(0, Math.sin(time * 3.1 + sp.phase));
        if (twinkle < 0.15) continue;
        const sx = sp.x * width;
        const sy = sp.yRatio * height;
        const r = sp.size * twinkle;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.globalAlpha = twinkle * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.28, -r * 0.28);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.28, r * 0.28);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.28, r * 0.28);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * 0.28, -r * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 9. Waving Penguin with "Hi!" Speech Bubble + Foreground Walking Polar Bears
      const penguinScale = isMobile ? 0.78 : 1.04;
      const penguinX = isMobile ? width * 0.83 : width * 0.82;
      const penguinGroundY =
        fgHillY + Math.sin(penguinX * 0.0045 - time * 0.35 + 1) * 9 + 4;

      drawWavingPenguin(
        ctx,
        penguinX,
        penguinGroundY,
        penguinScale,
        time,
        reducedMotion,
        greetingRef.current
      );

      const momScale = isMobile ? 0.84 : 1.12;
      const cubScale = isMobile ? 0.48 : 0.64;
      const cubX = momX - (isMobile ? 54 : 74);

      const cubGroundY =
        fgHillY + Math.sin(cubX * 0.0045 - time * 0.35 + 1) * 9 + 7;
      const momGroundY =
        fgHillY + Math.sin(momX * 0.0045 - time * 0.35 + 1) * 9 + 9;

      drawCartoonPolarBear(
        ctx,
        cubX,
        cubGroundY,
        cubScale,
        strideT * 1.3 + 0.7,
        time,
        false,
        0.98,
        false
      );

      drawCartoonPolarBear(
        ctx,
        momX,
        momGroundY,
        momScale,
        strideT,
        time,
        false,
        1,
        true
      );

      // 10. Animated Snow Puffs & Cold Bear Breath Mist
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.radius += 7 * dt;
        p.alpha -= 0.75 * dt;
        if (p.alpha <= 0) {
          puffs.splice(i, 1);
          continue;
        }
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius);
        g.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
        g.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 11. Animated Wind Gusts + Swirling Snowflakes & Rotating Ice Shards
      const gust = Math.sin(time * 0.7) * 18;

      for (const s of snowflakes) {
        if (!reducedMotion) {
          s.x += (s.vx + gust + Math.sin(time * 1.4 + s.wobble) * 12) * dt;
          s.y += (s.vy + Math.cos(time * 1.1 + s.wobble) * 8) * dt;
          s.rot += s.vRot * dt;
          if (s.x > width + 20) s.x = -20;
          if (s.y > height + 20) {
            s.y = -20;
            s.x = Math.random() * width;
          }
        }
        drawVectorSnowflake(ctx, s.x, s.y, s.size, s.rot, s.alpha, s.isStar, snowSprite);
      }

      for (const shard of iceShards) {
        if (!reducedMotion) {
          shard.x += (shard.vx + gust * 1.25 + Math.sin(time * 1.2 + shard.wobble) * 15) * dt;
          shard.y += (shard.vy + Math.cos(time + shard.wobble) * 10) * dt;
          shard.rot += shard.vRot * dt;
          if (shard.x > width + shard.size) shard.x = -shard.size;
          if (shard.y > height + shard.size) {
            shard.y = -shard.size;
            shard.x = Math.random() * width;
          }
        }
        drawAnimatedIceCrystal(
          ctx,
          shard.x,
          shard.y,
          shard.size,
          shard.rot,
          shard.alpha,
          shard.variant
        );
      }

      if (!reducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      if (reducedMotion) return;
      if (!document.hidden && !rafId) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(tick);
      } else if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[1]"
      aria-hidden="true"
    />
  );
}

export function AuthGate() {
  const { signInWithGoogle } = useAppData();
  const { t, tr } = useLanguage();
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async () => {
    setSigningIn(true);
    setErrorMsg('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : tr('Sign-in failed. Please try again.', 'লগইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।')
      );
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden overflow-y-auto bg-sky-100 flex flex-col">
      {/* Fully Animated Illustrated Arctic Scene: Sky, Clouds, Aurora, Mountains, Polar Bears, Penguin, Snow & Flying Ice */}
      <AnimatedArcticSceneCanvas greetingText={t('Hi!')} />

      {/* Top Controls: EN <-> Bangla Switcher & Install App Button (non-overlapping on mobile & PC) */}
      <div className="relative z-20 w-full flex items-center justify-end gap-2 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-2 sm:fixed sm:top-4 sm:right-4 sm:w-auto sm:p-0">
        <PWAInstallButton compact />
        <LanguageToggle compact />
      </div>

      {/* Main Centered Login Content (transparent light-blue icy view on mobile, frosted card on PC/tablet) */}
      <div className="relative z-10 flex-1 flex flex-col justify-center items-center w-full px-5 pt-2 pb-36 sm:p-6 sm:pb-36">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-sm w-full bg-transparent border-0 shadow-none p-1 space-y-5 sm:bg-white/75 sm:backdrop-blur-xl sm:border sm:border-white/90 sm:rounded-3xl sm:p-7 sm:shadow-2xl sm:shadow-sky-950/15"
        >
          <div className="text-center space-y-2">
            <motion.div
              animate={{ y: [0, -3.5, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white flex items-center justify-center mx-auto shadow-md shadow-sky-500/25 icy-shimmer"
            >
              <Snowflake className="w-6 h-6 animate-snowflake-gentle" />
            </motion.div>
            <h1 className="text-2xl font-bold text-sky-950 sm:text-slate-900 tracking-tight">
              {t('HisabDesk BD')}
            </h1>
            <p className="text-sm font-medium text-sky-900/90 sm:text-slate-700 leading-snug">
              {t('Orders, expenses & live fund — synced online & offline.')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs font-semibold text-sky-950 sm:text-slate-800">
            {[
              { icon: Building2, label: t('Multi-Business'), delay: 0.08 },
              { icon: FileSpreadsheet, label: t('Orders & CSV'), delay: 0.14 },
              { icon: Wallet, label: t('Live Fund & Baki'), delay: 0.2 },
              { icon: CloudOff, label: t('Offline Ready'), delay: 0.26 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: item.delay }}
                  whileHover={{ y: -2, scale: 1.02 }}
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-sky-200/40 border border-sky-300/70 sm:bg-white/80 sm:border-sky-200/80 sm:shadow-sm sm:shadow-sky-900/5"
                >
                  <Icon className="w-4 h-4 text-sky-700 sm:text-sky-600 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </motion.div>
              );
            })}
          </div>

          {errorMsg && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-3 rounded-xl bg-red-50/90 border border-red-200 text-xs text-red-700 text-center"
            >
              {errorMsg}
            </motion.div>
          )}

          <motion.button
            type="button"
            onClick={handleLogin}
            disabled={signingIn}
            whileHover={{ scale: 1.015 }}
            whileTap={{ scale: 0.975 }}
            className="icy-shimmer w-full min-h-[48px] px-5 py-3 bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700 disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-md shadow-sky-600/25 transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{signingIn ? t('Signing in...') : t('Continue with Google')}</span>
          </motion.button>

          <p className="text-[11px] font-medium text-center text-sky-900/85 sm:text-slate-600">
            {t('Private & encrypted under your Google account')}
          </p>
        </motion.div>
      </div>
    </div>
  );
}
