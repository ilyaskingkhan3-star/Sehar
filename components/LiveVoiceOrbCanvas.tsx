import React, { useEffect, useRef } from 'react';
import { SmartVoiceState } from '../types';
import { ttsEngine } from '../services/ttsEngine';

export interface LiveVoiceOrbCanvasProps {
  voiceState: SmartVoiceState;
  micAudioLevel: number;
  getMicFrequencyData?: (target?: Uint8Array) => Uint8Array | null;
  onPress: () => void;
  ariaLabel?: string;
  sizeVariant?: 'hero' | 'fullscreen';
  className?: string;
}

interface SoundRipple {
  radiusFactor: number;
  alpha: number;
  speed: number;
  hue: 'cyan' | 'violet' | 'blue' | 'purple';
}

interface OrbParticle3D {
  theta: number;
  phi: number;
  thetaSpeed: number;
  phiSpeed: number;
  orbitScale: number;
  size: number;
  hue: 'cyan' | 'blue' | 'violet' | 'purple';
  twinkleOffset: number;
}

const NUM_WAVE_POINTS = 80;
const PARTICLE_COUNT = 44;

function createOrbParticles(): OrbParticle3D[] {
  const hues: OrbParticle3D['hue'][] = ['cyan', 'blue', 'violet', 'purple'];
  const particles: OrbParticle3D[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Golden-angle spherical distribution for balanced 3D coverage
    const t = i / PARTICLE_COUNT;
    const phi = Math.acos(1 - 2 * t);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    particles.push({
      theta,
      phi,
      thetaSpeed: (0.28 + (i % 7) * 0.065) * (i % 2 === 0 ? 1 : -0.85),
      phiSpeed: 0.08 + (i % 5) * 0.025,
      orbitScale: 0.72 + (i % 9) * 0.055,
      size: 1.1 + (i % 4) * 0.45,
      hue: hues[i % hues.length],
      twinkleOffset: i * 0.73,
    });
  }
  return particles;
}

function getHueRgb(hue: OrbParticle3D['hue']): string {
  switch (hue) {
    case 'cyan':
      return '34, 211, 238';
    case 'blue':
      return '59, 130, 246';
    case 'purple':
      return '192, 132, 252';
    default:
      return '139, 92, 246';
  }
}

export const LiveVoiceOrbCanvas: React.FC<LiveVoiceOrbCanvasProps> = ({
  voiceState,
  micAudioLevel,
  getMicFrequencyData,
  onPress,
  ariaLabel,
  sizeVariant = 'hero',
  className = '',
}) => {
  const containerRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef<SmartVoiceState>(voiceState);
  const micLevelRef = useRef<number>(micAudioLevel);
  const getMicFreqRef = useRef(getMicFrequencyData);

  useEffect(() => {
    stateRef.current = voiceState;
  }, [voiceState]);

  useEffect(() => {
    micLevelRef.current = micAudioLevel;
  }, [micAudioLevel]);

  useEffect(() => {
    getMicFreqRef.current = getMicFrequencyData;
  }, [getMicFrequencyData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let cssSize = 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const nextSize = Math.max(220, Math.min(rect.width || 340, rect.height || 340));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cssSize = nextSize;
      canvas.width = Math.round(nextSize * dpr);
      canvas.height = Math.round(nextSize * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    let resizeObs: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver(resizeCanvas);
      resizeObs.observe(container);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    const freqBuffer = new Uint8Array(256);
    const smoothedBins = new Float32Array(NUM_WAVE_POINTS);
    const particles = createOrbParticles();
    const ripples: SoundRipple[] = [];

    let smoothedEnergy = 0;
    let listenBlend = 0;
    let thinkBlend = 0;
    let speakBlend = 0;
    let interruptBlend = 0;
    let phase = 0;
    let lastTime = performance.now();
    let lastRippleSpawn = 0;
    let prevState: SmartVoiceState = stateRef.current;
    let rafId = 0;

    const spawnRipple = (strength: number, hue: SoundRipple['hue']) => {
      if (ripples.length >= 6) ripples.shift();
      ripples.push({
        radiusFactor: 1.0,
        alpha: Math.min(0.8, 0.28 + strength * 0.52),
        speed: 0.34 + strength * 0.44,
        hue,
      });
    };

    const drawParticles = (
      cx: number,
      cy: number,
      baseRadius: number,
      frontPass: boolean
    ) => {
      const spinBoost = 1 + thinkBlend * 2.6 + speakBlend * 0.7 + smoothedEnergy * 1.1;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = p.theta + phase * p.thetaSpeed * spinBoost;
        const ph = p.phi + Math.sin(phase * p.phiSpeed + p.twinkleOffset) * 0.35;
        const sinPhi = Math.sin(ph);
        const x3d = sinPhi * Math.cos(t);
        const y3d = Math.cos(ph);
        const z3d = sinPhi * Math.sin(t);

        const isFront = z3d >= 0;
        if (isFront !== frontPass) continue;

        // Expand particles slightly outward during THINKING vortex and voice peaks
        const radialScale =
          baseRadius *
          (p.orbitScale + thinkBlend * 0.24 + smoothedEnergy * 0.14);
        const perspective = 1 / (1 - z3d * 0.28);
        const px = cx + x3d * radialScale * perspective;
        const py = cy + y3d * radialScale * perspective;

        const twinkle =
          0.55 + 0.45 * Math.sin(phase * 2.4 + p.twinkleOffset);
        const depthAlpha = isFront ? 0.55 + z3d * 0.45 : 0.18 + (z3d + 1) * 0.14;
        const alpha =
          Math.min(1, depthAlpha * twinkle * (0.65 + thinkBlend * 0.45 + smoothedEnergy * 0.35));

        const r = Math.max(0.7, p.size * perspective * (1 + smoothedEnergy * 0.35));
        const rgb = getHueRgb(p.hue);

        // Crisp luminous core + soft tight radial falloff (no muddy blur)
        const pGrad = ctx.createRadialGradient(px, py, 0, px, py, r * 3.1);
        pGrad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`);
        pGrad.addColorStop(0.35, `rgba(${rgb}, ${(alpha * 0.78).toFixed(3)})`);
        pGrad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(px, py, r * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawFrame = (now: number) => {
      if (typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        rafId = requestAnimationFrame(drawFrame);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;

      const activeState = stateRef.current;
      if (activeState !== prevState) {
        if (activeState === 'LISTENING') {
          spawnRipple(0.48, 'cyan');
        } else if (activeState === 'SPEAKING') {
          spawnRipple(0.45, 'violet');
        } else if (activeState === 'INTERRUPTED') {
          interruptBlend = 1;
          spawnRipple(0.75, 'cyan');
        }
        prevState = activeState;
      }

      const isListen = activeState === 'LISTENING' ? 1 : 0;
      const isThink = activeState === 'PROCESSING' || activeState === 'THINKING' ? 1 : 0;
      const isSpeak = activeState === 'SPEAKING' ? 1 : 0;
      const isInterrupt = activeState === 'INTERRUPTED' ? 1 : 0;

      const blendRate = 1 - Math.exp(-dt * 8.0);
      listenBlend += (isListen - listenBlend) * blendRate;
      thinkBlend += (isThink - thinkBlend) * blendRate;
      speakBlend += (isSpeak - speakBlend) * blendRate;
      interruptBlend += (isInterrupt - interruptBlend) * Math.min(1, dt * 11);

      let rawBins: Uint8Array | null = null;
      let instantEnergy = 0;

      if (activeState === 'LISTENING') {
        rawBins = getMicFreqRef.current?.(freqBuffer) || null;
        if (rawBins) {
          let sum = 0;
          const usefulBins = Math.min(96, rawBins.length);
          for (let i = 0; i < usefulBins; i++) {
            sum += rawBins[i] / 255;
          }
          instantEnergy = Math.min(1, Math.max(micLevelRef.current, (sum / usefulBins) * 2.15));
        } else {
          instantEnergy = micLevelRef.current;
        }

        if (instantEnergy > 0.1 && now - lastRippleSpawn > 230) {
          lastRippleSpawn = now;
          spawnRipple(instantEnergy, instantEnergy > 0.36 ? 'cyan' : 'blue');
        }
      } else if (activeState === 'SPEAKING') {
        rawBins = ttsEngine.getFrequencyData(freqBuffer);
        const liveTtsLevel = ttsEngine.getLiveAudioLevel();
        if (rawBins) {
          let sum = 0;
          const usefulBins = Math.min(84, rawBins.length);
          for (let i = 0; i < usefulBins; i++) {
            sum += rawBins[i] / 255;
          }
          instantEnergy = Math.min(1, Math.max(liveTtsLevel, (sum / usefulBins) * 2.05));
        } else {
          instantEnergy = liveTtsLevel;
        }

        if (instantEnergy > 0.2 && now - lastRippleSpawn > 300) {
          lastRippleSpawn = now;
          spawnRipple(instantEnergy * 0.9, instantEnergy > 0.45 ? 'purple' : 'violet');
        }
      } else if (activeState === 'PROCESSING' || activeState === 'THINKING') {
        instantEnergy = 0.24;
      } else if (activeState === 'INTERRUPTED') {
        instantEnergy = 0.35;
      }

      const energySmoothing = instantEnergy > smoothedEnergy ? 0.36 : 0.16;
      smoothedEnergy += (instantEnergy - smoothedEnergy) * energySmoothing;

      const usableBinSpan = rawBins ? Math.min(80, Math.floor(rawBins.length * 0.65)) : 0;
      for (let i = 0; i < NUM_WAVE_POINTS; i++) {
        let targetBin = 0;
        if (rawBins && usableBinSpan > 0) {
          const halfIdx = i <= NUM_WAVE_POINTS / 2 ? i : NUM_WAVE_POINTS - i;
          const binIdx = Math.min(
            usableBinSpan - 1,
            Math.floor((halfIdx / (NUM_WAVE_POINTS / 2)) * usableBinSpan)
          );
          targetBin = rawBins[binIdx] / 255;
        } else if (activeState === 'SPEAKING') {
          targetBin = smoothedEnergy * (0.42 + 0.38 * Math.sin(phase * 3.4 + i * 0.32));
        } else if (activeState === 'PROCESSING' || activeState === 'THINKING') {
          targetBin = 0.14 + 0.12 * Math.sin(phase * 4.2 + i * 0.26);
        }
        smoothedBins[i] += (targetBin - smoothedBins[i]) * 0.28;
      }

      phase += dt * (1.15 + thinkBlend * 2.4 + speakBlend * 1.45 + smoothedEnergy * 1.9);

      // Floating vertical breath + subtle contraction when interrupted
      const cx = cssSize / 2;
      const floatY = Math.sin(phase * 0.85) * (2.6 * (1 - smoothedEnergy * 0.5));
      const cy = cssSize / 2 + floatY;
      const breathe = Math.sin(phase * 1.1) * 0.022;
      const interruptScale = -interruptBlend * 0.032;
      const baseRadius = cssSize * (0.28 + breathe + interruptScale + smoothedEnergy * 0.052);

      ctx.clearRect(0, 0, cssSize, cssSize);

      // 1. Clean volumetric outer aura on OLED black (Blue / Violet / Purple / Cyan)
      const ambientR = cssSize * 0.495;
      const ambientGrad = ctx.createRadialGradient(cx, cy, baseRadius * 0.35, cx, cy, ambientR);
      const auraIntensity = 0.24 + smoothedEnergy * 0.32 + (listenBlend + speakBlend + thinkBlend) * 0.12;
      ambientGrad.addColorStop(0, `rgba(59, 130, 246, ${(auraIntensity * 0.88).toFixed(3)})`);
      ambientGrad.addColorStop(0.38, `rgba(124, 58, 237, ${(auraIntensity * 0.56).toFixed(3)})`);
      ambientGrad.addColorStop(0.68, `rgba(6, 182, 212, ${(auraIntensity * 0.22).toFixed(3)})`);
      ambientGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ambientGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, ambientR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Back-hemisphere 3D particles (depth layer behind sphere)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawParticles(cx, cy, baseRadius, false);
      ctx.restore();

      // 3. Expanding sound wave ripples
      for (let rIdx = ripples.length - 1; rIdx >= 0; rIdx--) {
        const rp = ripples[rIdx];
        rp.radiusFactor += rp.speed * dt;
        rp.alpha -= dt * 0.62;
        if (rp.alpha <= 0.01 || rp.radiusFactor > 1.78) {
          ripples.splice(rIdx, 1);
          continue;
        }
        const rgb = getHueRgb(rp.hue);
        ctx.strokeStyle = `rgba(${rgb}, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.65;
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * rp.radiusFactor, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 4. Real-time Audio Reactive Wave Ring & Radial Spectrum Bars
      const waveActivity = Math.max(listenBlend, speakBlend, thinkBlend * 0.75);
      if (waveActivity > 0.02 || smoothedEnergy > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        ctx.beginPath();
        for (let i = 0; i <= NUM_WAVE_POINTS; i++) {
          const idx = i % NUM_WAVE_POINTS;
          const angle = (idx / NUM_WAVE_POINTS) * Math.PI * 2 - Math.PI / 2;
          const amp = smoothedBins[idx];
          const r =
            baseRadius * 1.06 +
            amp * cssSize * (0.072 * listenBlend + 0.085 * speakBlend + 0.028 * thinkBlend);
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();

        const waveGrad = ctx.createLinearGradient(
          cx - baseRadius,
          cy - baseRadius,
          cx + baseRadius,
          cy + baseRadius
        );
        waveGrad.addColorStop(0, `rgba(34, 211, 238, ${(0.45 + smoothedEnergy * 0.45).toFixed(2)})`);
        waveGrad.addColorStop(0.5, `rgba(59, 130, 246, ${(0.45 + smoothedEnergy * 0.45).toFixed(2)})`);
        waveGrad.addColorStop(1, `rgba(168, 85, 247, ${(0.45 + smoothedEnergy * 0.45).toFixed(2)})`);
        ctx.strokeStyle = waveGrad;
        ctx.lineWidth = 1.9;
        ctx.stroke();

        const barCount = 52;
        for (let b = 0; b < barCount; b++) {
          const sampleIdx = Math.floor((b / barCount) * NUM_WAVE_POINTS);
          const amp = smoothedBins[sampleIdx];
          if (amp < 0.025) continue;
          const angle = (b / barCount) * Math.PI * 2 - Math.PI / 2;
          const rStart = baseRadius * 1.05;
          const barLen = amp * cssSize * 0.072 * Math.max(waveActivity, 0.35);
          const x1 = cx + Math.cos(angle) * rStart;
          const y1 = cy + Math.sin(angle) * rStart;
          const x2 = cx + Math.cos(angle) * (rStart + barLen);
          const y2 = cy + Math.sin(angle) * (rStart + barLen);

          ctx.strokeStyle =
            b % 3 === 0
              ? `rgba(34, 211, 238, ${(0.28 + amp * 0.68).toFixed(2)})`
              : b % 3 === 1
              ? `rgba(96, 165, 250, ${(0.26 + amp * 0.65).toFixed(2)})`
              : `rgba(168, 85, 247, ${(0.28 + amp * 0.68).toFixed(2)})`;
          ctx.lineWidth = 1.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. 3D Volumetric Liquid Energy Sphere
      ctx.save();
      ctx.beginPath();
      const bodySegments = 72;
      for (let i = 0; i <= bodySegments; i++) {
        const idx = i % bodySegments;
        const angle = (idx / bodySegments) * Math.PI * 2;
        const binIndex = Math.floor((idx / bodySegments) * NUM_WAVE_POINTS) % NUM_WAVE_POINTS;
        const binAmp = smoothedBins[binIndex];
        const liquidDeform =
          Math.sin(angle * 3 + phase * 1.8) * (1.1 + smoothedEnergy * 4.2) +
          Math.cos(angle * 5 - phase * 1.35) * (0.7 + smoothedEnergy * 2.5) +
          binAmp * (5.2 * (listenBlend + speakBlend));
        const r = baseRadius + liquidDeform;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();

      // Deep 3D spherical volumetric base shading (key light top-left, deep indigo rim shadow)
      const sphereBaseGrad = ctx.createRadialGradient(
        cx - baseRadius * 0.28,
        cy - baseRadius * 0.3,
        baseRadius * 0.06,
        cx + baseRadius * 0.08,
        cy + baseRadius * 0.1,
        baseRadius * 1.06
      );
      sphereBaseGrad.addColorStop(0, '#1D2B5E');
      sphereBaseGrad.addColorStop(0.38, '#0D1536');
      sphereBaseGrad.addColorStop(0.76, '#060A1B');
      sphereBaseGrad.addColorStop(1, '#02030A');
      ctx.fillStyle = sphereBaseGrad;
      ctx.fill();
      ctx.clip();

      // Multi-layer flowing internal liquid energy lobes
      ctx.globalCompositeOperation = 'lighter';

      const drawEnergyLobe = (
        angleOffset: number,
        distFactor: number,
        radiusFactor: number,
        cInner: string,
        cOuter: string
      ) => {
        const lx = cx + Math.cos(phase * 1.12 + angleOffset) * baseRadius * distFactor;
        const ly = cy + Math.sin(phase * 0.88 + angleOffset) * baseRadius * distFactor;
        const lr = baseRadius * (radiusFactor + smoothedEnergy * 0.24);
        const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
        grad.addColorStop(0, cInner);
        grad.addColorStop(1, cOuter);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      };

      const cyanAlpha = Math.min(0.92, 0.44 + listenBlend * 0.3 + smoothedEnergy * 0.34);
      const violetAlpha = Math.min(0.94, 0.44 + speakBlend * 0.32 + smoothedEnergy * 0.32);
      const blueAlpha = Math.min(0.92, 0.48 + thinkBlend * 0.26 + smoothedEnergy * 0.28);
      const purpleAlpha = Math.min(0.85, 0.32 + (speakBlend + thinkBlend) * 0.25 + smoothedEnergy * 0.25);

      drawEnergyLobe(0, 0.35, 0.84, `rgba(6, 182, 212, ${cyanAlpha.toFixed(2)})`, 'rgba(6, 182, 212, 0)');
      drawEnergyLobe(
        (Math.PI * 2) / 3,
        0.36,
        0.86,
        `rgba(139, 92, 246, ${violetAlpha.toFixed(2)})`,
        'rgba(139, 92, 246, 0)'
      );
      drawEnergyLobe(
        (Math.PI * 4) / 3,
        0.32,
        0.8,
        `rgba(37, 99, 235, ${blueAlpha.toFixed(2)})`,
        'rgba(37, 99, 235, 0)'
      );
      drawEnergyLobe(
        Math.PI,
        0.24,
        0.7,
        `rgba(168, 85, 247, ${purpleAlpha.toFixed(2)})`,
        'rgba(168, 85, 247, 0)'
      );

      // 3D Latitude liquid energy waves flowing across the sphere
      const ribbonCount = 5;
      for (let w = 0; w < ribbonCount; w++) {
        ctx.beginPath();
        const yNorm = (w - 2) * 0.22;
        const yBase = cy + yNorm * baseRadius;
        const latChord = Math.sqrt(Math.max(0.15, 1 - yNorm * yNorm));
        const ampScale =
          baseRadius * (0.055 + smoothedEnergy * 0.32 + speakBlend * 0.14 + listenBlend * 0.1);
        for (let x = cx - baseRadius; x <= cx + baseRadius; x += 3) {
          const normX = (x - cx) / baseRadius;
          const envelope = Math.max(0, 1 - normX * normX) * latChord;
          const yOffset =
            Math.sin(normX * (3.0 + w * 0.75) + phase * (2.3 + w * 0.45) + w * 1.1) *
            ampScale *
            envelope;
          if (x === cx - baseRadius) ctx.moveTo(x, yBase + yOffset);
          else ctx.lineTo(x, yBase + yOffset);
        }
        ctx.strokeStyle =
          w % 3 === 0
            ? `rgba(103, 232, 249, ${(0.28 + smoothedEnergy * 0.55).toFixed(2)})`
            : w % 3 === 1
            ? `rgba(192, 132, 252, ${(0.28 + smoothedEnergy * 0.5).toFixed(2)})`
            : `rgba(96, 165, 250, ${(0.26 + smoothedEnergy * 0.48).toFixed(2)})`;
        ctx.lineWidth = w === 2 ? 2.1 : 1.35;
        ctx.stroke();
      }

      // 3D Fresnel inner rim illumination + bottom-right bounce light
      const fresnelGrad = ctx.createRadialGradient(
        cx,
        cy,
        baseRadius * 0.56,
        cx,
        cy,
        baseRadius
      );
      fresnelGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      fresnelGrad.addColorStop(0.78, 'rgba(59, 130, 246, 0.16)');
      fresnelGrad.addColorStop(0.95, 'rgba(103, 232, 249, 0.42)');
      fresnelGrad.addColorStop(1, 'rgba(167, 139, 250, 0.55)');
      ctx.fillStyle = fresnelGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.fill();

      // Top-left 3D glass caustic highlight
      const specGrad = ctx.createRadialGradient(
        cx - baseRadius * 0.34,
        cy - baseRadius * 0.38,
        0,
        cx - baseRadius * 0.34,
        cy - baseRadius * 0.38,
        baseRadius * 0.52
      );
      specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      specGrad.addColorStop(0.4, 'rgba(186, 230, 253, 0.14)');
      specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.arc(cx - baseRadius * 0.34, cy - baseRadius * 0.38, baseRadius * 0.52, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // 6. Crisp Soft-Glowing Outer Rim
      const rimGrad = ctx.createLinearGradient(
        cx - baseRadius,
        cy - baseRadius,
        cx + baseRadius,
        cy + baseRadius
      );
      rimGrad.addColorStop(0, `rgba(103, 232, 249, ${(0.68 + smoothedEnergy * 0.32).toFixed(2)})`);
      rimGrad.addColorStop(0.5, `rgba(59, 130, 246, ${(0.62 + smoothedEnergy * 0.35).toFixed(2)})`);
      rimGrad.addColorStop(1, `rgba(168, 85, 247, ${(0.72 + smoothedEnergy * 0.28).toFixed(2)})`);

      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 1.6 + smoothedEnergy * 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // 7. Front-hemisphere 3D particles (float over the sphere for authentic 3D depth)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawParticles(cx, cy, baseRadius, true);
      ctx.restore();

      // 8. Thinking Vortex Orbital Arcs
      if (thinkBlend > 0.04) {
        ctx.save();
        ctx.strokeStyle = `rgba(34, 211, 238, ${(thinkBlend * 0.9).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * 1.13, phase * 3.4, phase * 3.4 + Math.PI * 0.58);
        ctx.stroke();

        ctx.strokeStyle = `rgba(168, 85, 247, ${(thinkBlend * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          baseRadius * 1.13,
          phase * 3.4 + Math.PI,
          phase * 3.4 + Math.PI * 1.52
        );
        ctx.stroke();

        ctx.strokeStyle = `rgba(96, 165, 250, ${(thinkBlend * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius * 1.2, -phase * 2.3, -phase * 2.3 + Math.PI * 0.45);
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      if (resizeObs) {
        resizeObs.disconnect();
      } else {
        window.removeEventListener('resize', resizeCanvas);
      }
    };
  }, []);

  const sfxAttr =
    voiceState === 'LISTENING' || voiceState === 'PROCESSING' || voiceState === 'THINKING'
      ? 'voice-stop'
      : 'voice-start';

  const sizeClass =
    sizeVariant === 'fullscreen'
      ? 'w-[285px] sm:w-[350px] md:w-[400px] max-w-[82vw] max-h-[48dvh]'
      : 'w-[250px] sm:w-[300px] md:w-[330px] max-w-[78vw] max-h-[42dvh]';

  return (
    <button
      ref={containerRef}
      id="central-voice-button"
      type="button"
      data-sfx={sfxAttr}
      onClick={onPress}
      aria-label={ariaLabel || 'Toggle URFI Live Voice Assistant'}
      className={`relative aspect-square ${sizeClass} flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 transition-transform duration-150 active:scale-[0.97] cursor-pointer select-none ${className}`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full pointer-events-none block"
        aria-hidden="true"
      />
    </button>
  );
};

export default LiveVoiceOrbCanvas;
