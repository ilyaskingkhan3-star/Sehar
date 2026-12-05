import React from 'react';
import { Languages } from 'lucide-react';
import { ChatScriptMode } from '../types';

interface ScriptModeToggleProps {
  currentMode: ChatScriptMode;
  onChange: (mode: ChatScriptMode) => void;
  showPreview?: boolean;
}

export const ScriptModeToggle: React.FC<ScriptModeToggleProps> = ({
  currentMode,
  onChange,
  showPreview = false,
}) => {
  return (
    <div className="pt-3 border-t border-white/10 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Languages className="w-3.5 h-3.5 text-[#00E5FF]" />
          <span className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold">
            Chat Response Script
          </span>
        </div>
        <span className="text-[9px] font-mono text-[#00E5FF]">
          {currentMode === 'nastaliq' ? 'Nastaliq Urdu' : 'Roman Urdu'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange('roman')}
          className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
            currentMode === 'roman'
              ? 'bg-[#00BFFF]/20 border-[#00E5FF] text-white shadow-[0_0_10px_rgba(0,229,255,0.2)]'
              : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:text-white'
          }`}
        >
          <p className="text-xs font-bold">Roman Urdu</p>
          <p className="text-[9px] text-[#9AA4B2] mt-0.5">English letters (Assalamualaikum)</p>
        </button>

        <button
          type="button"
          onClick={() => onChange('nastaliq')}
          className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
            currentMode === 'nastaliq'
              ? 'bg-[#7C4DFF]/20 border-[#7C4DFF] text-white shadow-[0_0_10px_rgba(124,77,255,0.3)]'
              : 'bg-white/[0.03] border-white/10 text-[#9AA4B2] hover:text-white'
          }`}
        >
          <p className="text-xs font-bold font-nastaliq">اردو نستعلیق</p>
          <p className="text-[9px] text-[#9AA4B2] mt-0.5">Pure Urdu Script</p>
        </button>
      </div>

      {showPreview && (
        <div
          dir={currentMode === 'nastaliq' ? 'rtl' : 'ltr'}
          className={`p-2.5 rounded-xl bg-[#050816]/80 border border-white/10 text-xs ${
            currentMode === 'nastaliq'
              ? 'font-nastaliq text-purple-100 leading-loose'
              : 'font-sans text-cyan-100'
          }`}
        >
          {currentMode === 'nastaliq'
            ? 'السلام علیکم! میں عرفی الیاس ہوں، آپ کی کیا مدد کر سکتی ہوں؟'
            : 'Assalamualaikum! Main URFI ILYAS hoon, aap ki kya madad kar sakti hoon?'}
        </div>
      )}
    </div>
  );
};

export default ScriptModeToggle;
