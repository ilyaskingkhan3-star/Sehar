import React from 'react';
import { 
  Home, 
  MessageSquare, 
  Mic, 
  CheckSquare, 
  Search, 
  Settings, 
  Brain, 
  Bot, 
  Sparkles,
  ShieldCheck,
  Sun,
  Moon
} from 'lucide-react';
import { ActiveView, UserProfile } from '../types';
import Logo from './Logo';
import { getTimeOfDayInfo, ThemeId } from '../services/theme';

interface DesktopSidebarProps {
  activeView: ActiveView;
  onNavigate: (view: ActiveView) => void;
  profile: UserProfile;
  isVoiceActive?: boolean;
  onOpenMemoryModal?: () => void;
  currentTheme?: ThemeId;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeView,
  onNavigate,
  profile,
  isVoiceActive = false,
  onOpenMemoryModal,
  currentTheme,
}) => {
  const timeInfo = getTimeOfDayInfo();
  const isEvening = timeInfo.phase === 'evening';

  const navItems = [
    { id: 'home' as ActiveView, label: 'Dashboard', icon: Home, desc: 'Overview & Status' },
    { id: 'chat' as ActiveView, label: 'Smart Chat', icon: MessageSquare, desc: 'Agent & Assistant' },
    { id: 'voice' as ActiveView, label: 'Voice Agent', icon: Mic, desc: 'Urdu & English Voice' },
    { id: 'tasks' as ActiveView, label: 'Task Center', icon: CheckSquare, desc: 'Execution & Ops' },
    { id: 'search' as ActiveView, label: 'Search Engine', icon: Search, desc: 'Knowledge & Web' },
    { id: 'settings' as ActiveView, label: 'Settings', icon: Settings, desc: 'System & Agent Ops' },
  ];

  return (
    <aside className="hidden md:flex flex-col w-64 lg:w-72 h-screen shrink-0 bg-[#050816]/95 backdrop-blur-2xl border-r border-[#00BFFF]/20 p-4 select-none relative z-30">
      {/* Brand Header */}
      <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/[0.02] border border-white/5 mb-6">
        <Logo size={36} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h1 className="text-sm font-bold text-white tracking-wider font-sans">
              URFI <span className="text-[#00E5FF]">ILYAS</span>
            </h1>
            <span className="px-1.5 py-0.2 rounded text-[8px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
              AI
            </span>
          </div>
          <p className="text-[9.5px] font-mono text-[#00E5FF] tracking-wider uppercase font-bold flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" />
            PERSONAL AI AGENT
          </p>
        </div>
      </div>

      {/* Agent Status Card */}
      <div className="p-3 rounded-2xl bg-[#0B1020]/80 border border-[#00BFFF]/20 mb-6 shadow-inner space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#10b981]" />
            <span className="text-[10px] font-mono font-bold text-white uppercase tracking-wider">
              {isVoiceActive ? 'VOICE LINK ACTIVE' : 'AGENT READY'}
            </span>
          </div>
          <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-[#00BFFF]/10 text-[#00E5FF] border border-[#00BFFF]/30">
            AUTONOMOUS
          </span>
        </div>

        <div className="text-[10px] text-slate-400 font-sans">
          Operator: <span className="text-white font-medium">{profile.name || 'Ilyas'}</span>
        </div>

        {/* Time of Day Theme pill */}
        <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[9px] font-mono text-slate-400">
          <span className="flex items-center gap-1">
            {isEvening ? <Moon className="w-3 h-3 text-amber-400" /> : <Sun className="w-3 h-3 text-[#00E5FF]" />}
            <span>{isEvening ? 'Sunset Gold' : 'Neural Aurora'}</span>
          </span>
          <span className="text-slate-500">{timeInfo.timeString}</span>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="space-y-1.5 flex-1 overflow-y-auto no-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          const isVoice = item.id === 'voice';

          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 p-3 rounded-2xl transition-all duration-200 text-left group cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#00BFFF]/20 to-[#00BFFF]/5 border border-[#00BFFF]/40 text-white shadow-[0_0_15px_rgba(0,191,255,0.2)]'
                  : 'hover:bg-white/[0.04] text-[#9AA4B2] hover:text-white border border-transparent'
              }`}
            >
              <div className={`p-2 rounded-xl transition-colors relative ${
                isActive
                  ? 'bg-[#00BFFF]/20 text-[#00E5FF]'
                  : 'bg-white/[0.03] text-[#9AA4B2] group-hover:text-white'
              }`}>
                <Icon className="w-4 h-4" strokeWidth={isActive ? 2 : 1.75} />
                {isVoice && isVoiceActive && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#00E5FF] animate-ping" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className={`text-xs font-bold font-sans tracking-wide ${isActive ? 'text-white' : 'text-slate-200'}`}>
                  {item.label}
                </div>
                <div className="text-[10px] text-slate-500 font-mono truncate">
                  {item.desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Memory & Safety Dock */}
      <div className="pt-4 border-t border-white/10 space-y-2">
        {onOpenMemoryModal && (
          <button
            onClick={onOpenMemoryModal}
            className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 text-slate-300 hover:text-white transition-all text-xs font-mono cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Brain className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>User Memory</span>
            </div>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              ACTIVE
            </span>
          </button>
        )}

        <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 px-1">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            Confirmed Actions
          </span>
          <span>v3.0 AGENT</span>
        </div>
      </div>
    </aside>
  );
};
