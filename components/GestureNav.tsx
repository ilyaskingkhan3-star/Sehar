import React from 'react';
import { Home, MessageSquare, Mic, Search, Settings } from 'lucide-react';
import { ActiveView } from '../types';

export interface GestureNavProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView, direction?: 'left' | 'right') => void;
  isVoiceActive?: boolean;
}

export interface NavItem {
  id: ActiveView;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'search', label: 'Search', icon: Search },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const GestureNav: React.FC<GestureNavProps> = ({
  activeView,
  onNavigate,
  isVoiceActive = false,
}) => {
  return (
    <nav 
      aria-label="Primary Mobile Navigation"
      className="fixed bottom-[max(0.75rem,calc(env(safe-area-inset-bottom,0px)+0.5rem))] left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md select-none pointer-events-auto md:hidden"
    >
      {/* 2027-2030 Floating Glassmorphic Dock */}
      <div className="flex items-center justify-between p-1.5 rounded-2xl bg-[#060B18]/85 backdrop-blur-2xl border border-[#00BFFF]/20 shadow-[0_10px_35px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.05]">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const isVoice = item.id === 'voice';

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`relative flex-1 flex flex-col items-center justify-center py-2 px-1.5 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-b from-[#00BFFF]/20 to-[#00E5FF]/10 text-[#00E5FF] border border-[#00BFFF]/35 shadow-[0_0_16px_rgba(0,191,255,0.28)]'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
              title={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {/* Icon with refined stroke & glowing active presence */}
              <div className="relative flex items-center justify-center">
                <Icon 
                  className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-200 ${
                    isActive ? 'scale-110' : 'group-hover:scale-105'
                  }`} 
                  strokeWidth={isActive ? 2.2 : 1.75} 
                />
                
                {/* Voice Link Active Pulsing Dot */}
                {isVoice && isVoiceActive && (
                  <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] animate-ping" />
                )}
              </div>

              {/* Text label */}
              <span className={`text-[10px] tracking-wide mt-1 font-medium transition-colors ${
                isActive ? 'text-[#00E5FF] font-semibold drop-shadow-[0_0_8px_rgba(0,229,255,0.5)]' : 'text-slate-400'
              }`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default GestureNav;
