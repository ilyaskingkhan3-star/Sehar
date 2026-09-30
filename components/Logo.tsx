import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  theme?: string;
  mood?: string;
  effectiveThemeConfig?: any;
  isActive?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ 
  className = "", 
  size = 40,
  isActive = true,
}: LogoProps) => {
  return (
    <div 
      className={`relative flex items-center justify-center rounded-xl bg-gradient-to-br from-[#0c142e] to-[#050816] border border-[#00BFFF]/35 shadow-[0_0_15px_rgba(0,191,255,0.25)] shrink-0 select-none overflow-hidden ${className}`} 
      style={{ width: size, height: size }}
      title="URFI AI - Neural Core"
    >
      {/* Ambient background glow behind bars */}
      <div className="absolute inset-0 bg-radial from-[#00E5FF]/20 via-transparent to-transparent pointer-events-none" />

      {/* Futuristic Sound Wave & Neural Core Bars */}
      <svg 
        viewBox="0 0 40 40" 
        className="w-3/4 h-3/4 relative z-10"
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer glowing equalizer sound wave bars */}
        <rect x="5" y="15" width="3" height="10" rx="1.5" fill="#00E5FF" className={isActive ? "animate-pulse" : ""} opacity="0.85" />
        <rect x="11" y="9" width="3.2" height="22" rx="1.6" fill="#00BFFF" />
        <rect x="18" y="5" width="4" height="30" rx="2" fill="#FFFFFF" className={isActive ? "drop-shadow-[0_0_6px_#00E5FF]" : ""} />
        <rect x="25.8" y="9" width="3.2" height="22" rx="1.6" fill="#00BFFF" />
        <rect x="32" y="15" width="3" height="10" rx="1.5" fill="#7C4DFF" className={isActive ? "animate-pulse" : ""} opacity="0.85" />
      </svg>
    </div>
  );
};

export default Logo;
