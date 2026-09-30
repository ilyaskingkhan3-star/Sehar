import React from 'react';
import { Type, Sparkles, Check, ArrowRightLeft } from 'lucide-react';
import { ChatScriptMode } from '../types';
import Logo from './Logo';

interface ScriptModeToggleProps {
  currentMode: ChatScriptMode;
  onChange: (mode: ChatScriptMode) => void;
  showPreview?: boolean;
}

export const ScriptModeToggle: React.FC<ScriptModeToggleProps> = ({
  currentMode,
  onChange,
  showPreview = true,
}) => {
  const isNastaliq = currentMode === 'nastaliq';

  const handleToggle = () => {
    const nextMode: ChatScriptMode = isNastaliq ? 'roman' : 'nastaliq';
    onChange(nextMode);
  };

  return (
    <div className="w-full space-y-4">
      {/* Visual Toggle Card */}
      <div 
        className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden ${
          isNastaliq 
            ? 'bg-[#0B1020]/90 border-[#7C4DFF]/40 shadow-[0_0_25px_rgba(124,77,255,0.18)]' 
            : 'bg-[#0B1020]/90 border-[#00BFFF]/40 shadow-[0_0_25px_rgba(0,191,255,0.18)]'
        }`}
      >
        {/* Ambient Top Glow */}
        <div 
          className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r transition-all duration-500 ${
            isNastaliq 
              ? 'from-transparent via-[#7C4DFF] to-transparent' 
              : 'from-transparent via-[#00BFFF] to-transparent'
          }`} 
        />

        {/* Header with Title & Active Status */}
        <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
          <div className="flex items-center gap-2">
            <div 
              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300 ${
                isNastaliq 
                  ? 'bg-[#7C4DFF]/20 text-[#A78BFA] border border-[#7C4DFF]/40' 
                  : 'bg-[#00BFFF]/20 text-[#00E5FF] border border-[#00BFFF]/40'
              }`}
            >
              <Type className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-mono font-bold text-white tracking-wider uppercase flex items-center gap-1.5">
                <span>GLOBAL SCRIPT MODE</span>
                <span className="text-[10px] text-[#9AA4B2] font-normal lowercase">(rسم الخط)</span>
              </h3>
              <p className="text-[10px] text-[#9AA4B2] font-sans">
                Real-time script toggle for chat bubbles & responses
              </p>
            </div>
          </div>

          {/* Active Mode Pill */}
          <div 
            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold border transition-all duration-300 flex items-center gap-1.5 shrink-0 ${
              isNastaliq 
                ? 'bg-[#7C4DFF]/20 text-[#A78BFA] border-[#7C4DFF]/50 shadow-[0_0_10px_rgba(124,77,255,0.3)]' 
                : 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00BFFF]/50 shadow-[0_0_10px_rgba(0,191,255,0.3)]'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full animate-ping ${isNastaliq ? 'bg-[#A78BFA]' : 'bg-[#00E5FF]'}`} />
            <span>{isNastaliq ? 'نستعلیق فعال' : 'ROMAN ACTIVE'}</span>
          </div>
        </div>

        {/* Dedicated Interactive Segmented Toggle Switch */}
        <div className="relative p-1 rounded-2xl bg-black/50 border border-white/10 backdrop-blur-md">
          {/* Animated Slider Track */}
          <div className="grid grid-cols-2 gap-1 relative z-10">
            {/* Roman Urdu Option */}
            <button
              type="button"
              onClick={() => onChange('roman')}
              className={`p-3 rounded-xl flex items-center justify-between text-left transition-all duration-300 group cursor-pointer ${
                !isNastaliq
                  ? 'bg-gradient-to-r from-[#00BFFF]/25 to-[#00E5FF]/15 border border-[#00E5FF]/60 text-white shadow-[0_0_15px_rgba(0,191,255,0.3)]'
                  : 'text-[#9AA4B2] hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div 
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs font-mono transition-all ${
                    !isNastaliq 
                      ? 'bg-[#00E5FF] text-slate-950 shadow-[0_0_8px_#00E5FF]' 
                      : 'bg-white/10 text-[#9AA4B2]'
                  }`}
                >
                  Aa
                </div>
                <div>
                  <p className="text-xs font-bold leading-tight flex items-center gap-1">
                    <span>Roman Urdu</span>
                    {!isNastaliq && <Check className="w-3 h-3 text-[#00E5FF]" />}
                  </p>
                  <p className="text-[10px] text-[#9AA4B2] font-mono leading-tight">English Letters</p>
                </div>
              </div>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-cyan-300 border border-white/5 hidden sm:inline">
                Aap kaise hain?
              </span>
            </button>

            {/* Nastaliq Urdu Script Option */}
            <button
              type="button"
              onClick={() => onChange('nastaliq')}
              className={`p-3 rounded-xl flex items-center justify-between text-left transition-all duration-300 group cursor-pointer ${
                isNastaliq
                  ? 'bg-gradient-to-r from-[#7C4DFF]/30 to-[#9d4edd]/20 border border-[#7C4DFF]/70 text-white shadow-[0_0_15px_rgba(124,77,255,0.35)]'
                  : 'text-[#9AA4B2] hover:text-white hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div 
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs font-nastaliq transition-all ${
                    isNastaliq 
                      ? 'bg-[#A78BFA] text-slate-950 shadow-[0_0_8px_#A78BFA]' 
                      : 'bg-white/10 text-[#9AA4B2]'
                  }`}
                >
                  ن
                </div>
                <div>
                  <p className="text-xs font-bold font-nastaliq leading-tight flex items-center gap-1">
                    <span>نستعلیق رسم الخط</span>
                    {isNastaliq && <Check className="w-3 h-3 text-[#A78BFA]" />}
                  </p>
                  <p className="text-[10px] text-[#9AA4B2] font-nastaliq leading-tight">خالص اردو رسم الخط</p>
                </div>
              </div>
              <span className="text-[11px] font-nastaliq px-1.5 py-0.5 rounded bg-black/40 text-purple-300 border border-white/5 hidden sm:inline">
                آپ کیسے ہیں؟
              </span>
            </button>
          </div>
        </div>

        {/* Dedicated Mechanical Switch Bar */}
        <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-[#9AA4B2]">
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#00E5FF]" />
            <span className="font-mono">Instant Toggle:</span>
            <span className="text-white font-medium">
              {isNastaliq ? 'Native Calligraphy (نستعلیق)' : 'Latin Alphabets (Roman)'}
            </span>
          </div>

          {/* iOS Style Sliding Switch Button */}
          <button
            type="button"
            role="switch"
            aria-checked={isNastaliq}
            onClick={handleToggle}
            className={`w-14 h-7 rounded-full p-1 transition-colors duration-300 relative focus:outline-none focus:ring-2 focus:ring-[#00E5FF] cursor-pointer ${
              isNastaliq ? 'bg-[#7C4DFF]' : 'bg-[#00BFFF]'
            }`}
            title={`Switch to ${isNastaliq ? 'Roman Urdu' : 'Nastaliq Urdu'}`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-300 flex items-center justify-center text-[9px] font-bold text-slate-950 ${
                isNastaliq ? 'translate-x-7' : 'translate-x-0'
              }`}
            >
              {isNastaliq ? 'ن' : 'Aa'}
            </div>
          </button>
        </div>
      </div>

      {/* Live Chat Bubble Preview */}
      {showPreview && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-[#00E5FF]" />
              REAL-TIME CHAT BUBBLE PREVIEW
            </span>
            <span className="text-[9px] font-mono text-[#00E5FF]">
              Live preview of active style
            </span>
          </div>

          {/* Sample Chat Message in the Active Style */}
          <div className="space-y-2 pt-1">
            {/* AI Response Preview Bubble */}
            <div className="flex flex-col items-start animate-in fade-in duration-300">
              <div className="flex items-center gap-1.5 mb-1 px-1">
                <div 
                  className={`w-4 h-4 rounded-full flex items-center justify-center transition-all ${
                    isNastaliq 
                      ? 'bg-[#7C4DFF]/30 shadow-[0_0_8px_#7C4DFF]' 
                      : 'bg-[#00BFFF]/30 shadow-[0_0_8px_#00E5FF]'
                  }`}
                >
                  <Logo size={12} />
                </div>
                <span className={`text-[10px] font-mono font-bold ${isNastaliq ? 'text-purple-300' : 'text-[#00E5FF]'}`}>
                  ILYAS AI
                </span>
                <span className={`text-[8px] font-mono px-1.5 py-0.2 rounded border ${
                  isNastaliq 
                    ? 'bg-[#7C4DFF]/20 text-purple-200 border-[#7C4DFF]/40 font-nastaliq' 
                    : 'bg-[#00BFFF]/15 text-cyan-300 border-[#00BFFF]/30'
                }`}>
                  {isNastaliq ? 'نستعلیق رسم الخط' : 'Aa Roman Urdu'}
                </span>
              </div>

              <div
                dir={isNastaliq ? 'rtl' : 'ltr'}
                className={`p-3.5 rounded-2xl border transition-all duration-300 max-w-[92%] sm:max-w-[85%] ${
                  isNastaliq
                    ? 'bg-[#0B1020]/90 border-[#7C4DFF]/40 text-purple-50 font-nastaliq text-sm sm:text-base leading-loose shadow-[0_4px_20px_rgba(124,77,255,0.15)] rounded-tl-sm'
                    : 'bg-[#0B1020]/90 border-[#00BFFF]/30 text-white font-sans text-xs sm:text-sm tracking-wide leading-relaxed shadow-[0_4px_20px_rgba(0,191,255,0.15)] rounded-tl-sm'
                }`}
              >
                {isNastaliq ? (
                  <p>
                    السلام علیکم! میں الیاس اے آئی ہوں، آپ کی ذاتی مددگار۔ میں آپ کی کیا مدد کر سکتی ہوں؟ کوئی بھی سوال پوچھیے یا کام بتائیے۔
                  </p>
                ) : (
                  <p>
                    Assalamualaikum! Main ILYAS AI hoon, aap ki personal voice assistant. Main aap ki kya madad kar sakti hoon? Koi bhi sawal poochiye ya task batayein.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
