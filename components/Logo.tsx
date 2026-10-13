import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  theme?: string;
  mood?: string;
  effectiveThemeConfig?: any;
  isActive?: boolean;
  variant?: 'full' | 'icon' | 'badge';
}

/**
 * SEHAR ILYAS AI — ORIGINAL FUTURISTIC AI LOGO
 * - Neural core energy center
 * - Elegant circular geometry suitable for Android app icon
 * - Subtle concentric harmonic waveform arcs
 * - Cyan & soft electric blue glow
 * - Premium, minimal, authentic
 */
export const Logo: React.FC<LogoProps> = ({ 
  className = "", 
  size = 40,
  isActive = true,
  variant = 'icon',
}: LogoProps) => {
  return (
    <div 
      className={`relative inline-flex items-center justify-center rounded-2xl bg-gradient-to-br from-[#0c1938] via-[#060d21] to-[#02050e] border border-[#00BFFF]/35 shadow-[0_0_20px_rgba(0,191,255,0.3)] shrink-0 select-none overflow-hidden transition-all duration-300 ${className}`} 
      style={{ width: size, height: size }}
      title="SEHAR ILYAS — Neural Core Identity"
      role="img"
      aria-label="SEHAR ILYAS AI Logo"
    >
      {/* Background radial energy field */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,229,255,0.22)_0%,rgba(37,99,235,0.08)_55%,transparent_75%)] pointer-events-none" />

      {/* SVG Neural Circular Geometry & Waveforms */}
      <svg 
        viewBox="0 0 100 100" 
        className="w-[82%] h-[82%] relative z-10" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Gradients */}
          <linearGradient id="seharGradOuter" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#00BFFF" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.9" />
          </linearGradient>

          <linearGradient id="seharGradCore" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#00E5FF" />
            <stop offset="100%" stopColor="#0088FF" />
          </linearGradient>

          <radialGradient id="seharCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="1" />
            <stop offset="60%" stopColor="#00BFFF" stopOpacity="0.4" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          <filter id="seharGlowFilter" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="2.5" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer Circular Orbital Ring with dashes */}
        <circle 
          cx="50" 
          cy="50" 
          r="43" 
          stroke="url(#seharGradOuter)" 
          strokeWidth="1.75" 
          strokeDasharray="5 3.5" 
          strokeOpacity="0.6"
          className={isActive ? "animate-[spin_40s_linear_infinite]" : ""}
          style={{ transformOrigin: '50px 50px' }}
        />

        {/* Orbiting Satellite Pulse Node */}
        <circle 
          cx="50" 
          cy="7" 
          r="2.2" 
          fill="#00E5FF" 
          className={isActive ? "animate-pulse" : ""}
          filter="url(#seharGlowFilter)"
        />

        {/* Concentric Subtle Waveform Arcs: 4 Quadrants forming a dynamic circular energy soundwave */}
        {/* Top Wave */}
        <path 
          d="M 28 35 C 38 28, 62 28, 72 35" 
          stroke="#00E5FF" 
          strokeWidth="2.2" 
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Bottom Wave */}
        <path 
          d="M 28 65 C 38 72, 62 72, 72 65" 
          stroke="#00BFFF" 
          strokeWidth="2.2" 
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
        {/* Left Wave */}
        <path 
          d="M 35 28 C 28 38, 28 62, 35 72" 
          stroke="#2563EB" 
          strokeWidth="2" 
          strokeLinecap="round"
          strokeOpacity="0.75"
        />
        {/* Right Wave */}
        <path 
          d="M 65 28 C 72 38, 72 62, 65 72" 
          stroke="#00E5FF" 
          strokeWidth="2" 
          strokeLinecap="round"
          strokeOpacity="0.75"
        />

        {/* Intermediate Waveform Accent Ticks */}
        <circle cx="50" cy="22" r="1.5" fill="#00E5FF" opacity="0.9" />
        <circle cx="50" cy="78" r="1.5" fill="#00BFFF" opacity="0.9" />
        <circle cx="22" cy="50" r="1.5" fill="#2563EB" opacity="0.9" />
        <circle cx="78" cy="50" r="1.5" fill="#00E5FF" opacity="0.9" />

        {/* Inner Secondary Ring */}
        <circle 
          cx="50" 
          cy="50" 
          r="26" 
          stroke="#00E5FF" 
          strokeWidth="1.25" 
          strokeOpacity="0.5" 
          strokeDasharray="2 3"
        />

        {/* Ambient Neural Core Glow */}
        <circle 
          cx="50" 
          cy="50" 
          r="16" 
          fill="url(#seharCoreGlow)" 
          className={isActive ? "animate-pulse" : ""}
        />

        {/* Central Luminous Neural Core (Sehar Energy Locus) */}
        <circle 
          cx="50" 
          cy="50" 
          r="10.5" 
          fill="url(#seharGradCore)" 
          filter="url(#seharGlowFilter)"
        />

        {/* Center Diamond Highlight / Pure White Spark */}
        <circle 
          cx="48.5" 
          cy="48.5" 
          r="3" 
          fill="#FFFFFF" 
          opacity="0.95"
        />
      </svg>
    </div>
  );
};

export default Logo;
