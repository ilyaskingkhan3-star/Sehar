import React, { useState } from 'react';
import { 
  Sparkles, 
  X, 
  Download, 
  Copy, 
  Check, 
  RefreshCw, 
  Image as ImageIcon,
  Zap
} from 'lucide-react';
import { generateAiImage } from '../services/geminiService';

interface AiImageGenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImageGenerated?: (imageUrl: string, prompt: string) => void;
}

export const AiImageGenModal: React.FC<AiImageGenModalProps> = ({
  isOpen,
  onClose,
  onImageGenerated,
}) => {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const promptSuggestions = [
    'Futuristic cyberpunk Lahore skyline at night, glowing neon cyan and purple skyscrapers',
    'Glowing holographic AI neural core floating in deep space, hyperrealistic 8k',
    'High-tech female android assistant with luminous electric blue circuitry',
    'Cybernetic sports car speeding across neon highway with cyan motion blur',
  ];

  if (!isOpen) return null;

  const handleGenerate = async (customPrompt?: string) => {
    const textToUse = customPrompt || prompt;
    if (!textToUse.trim() || isGenerating) return;

    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const url = await generateAiImage(textToUse);
      setGeneratedImage(url);
      if (onImageGenerated) {
        onImageGenerated(url, textToUse);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Image generation failed. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const link = document.createElement('a');
    link.href = generatedImage;
    link.download = `ilyas-ai-art-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in">
      <div className="w-full max-w-xl bg-[#0B1020] border border-[#00BFFF]/40 rounded-3xl p-5 sm:p-6 shadow-[0_0_50px_rgba(0,191,255,0.25)] space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#00BFFF]/15 border border-[#00BFFF]/30 text-[#00E5FF]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white tracking-wider uppercase font-sans">
                AI IMAGE <span className="text-[#00E5FF]">GENERATOR</span>
              </h2>
              <p className="text-[10px] text-[#9AA4B2] font-mono">
                Cyber-Tech Visual Synthesis Engine
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#9AA4B2] hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prompt Input */}
        <div className="space-y-2">
          <label className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block">
            Image Prompt Description
          </label>
          <div className="relative">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the futuristic image you want to generate..."
              rows={3}
              className="w-full p-3 rounded-2xl bg-[#050816] border border-[#00BFFF]/30 focus:border-[#00E5FF] text-xs sm:text-sm text-white placeholder:text-[#9AA4B2]/60 outline-none resize-none font-sans shadow-inner"
            />
          </div>

          {/* Quick Suggestions */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            <span className="text-[10px] font-mono text-[#9AA4B2] shrink-0">Try:</span>
            {promptSuggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => {
                  setPrompt(s);
                  handleGenerate(s);
                }}
                className="shrink-0 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 text-[10px] font-mono text-[#9AA4B2] hover:text-white transition-all truncate max-w-[200px]"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Generate Action Button */}
        <button
          onClick={() => handleGenerate()}
          disabled={!prompt.trim() || isGenerating}
          className="w-full py-3 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs uppercase font-mono tracking-wider shadow-[0_0_20px_rgba(0,229,255,0.4)] disabled:opacity-40 disabled:cursor-not-allowed hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2"
        >
          {isGenerating ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Synthesizing Visual Neural Matrix...</span>
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              <span>Generate Cyber Art</span>
            </>
          )}
        </button>

        {/* Error Notice */}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 font-mono">
            {errorMsg}
          </div>
        )}

        {/* Result Preview */}
        {generatedImage && (
          <div className="space-y-3 pt-2 animate-in zoom-in-95">
            <div className="relative rounded-2xl overflow-hidden border border-[#00BFFF]/40 shadow-2xl bg-[#050816] aspect-square max-h-80 mx-auto flex items-center justify-center">
              <img
                src={generatedImage}
                alt="Generated Art"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleDownload}
                className="flex-1 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span>Download Image</span>
              </button>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(prompt);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-white text-xs font-mono flex items-center gap-1.5 transition-all"
                title="Copy Prompt"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#9AA4B2]" />}
                <span>{copied ? 'Copied' : 'Copy Prompt'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
