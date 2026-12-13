import React, { useState, useRef } from 'react';
import { Camera, Upload, Sparkles, FileText, HelpCircle, Eye, Volume2, Copy, Check, X } from 'lucide-react';
import { UserProfile } from '../types';
import { analyzeImage } from '../services/geminiService';
import { speakText } from '../services/speechService';

interface ImageUnderstandingViewProps {
  profile: UserProfile;
}

export const ImageUnderstandingView: React.FC<ImageUnderstandingViewProps> = ({ profile }) => {
  const [imageFile, setImageFile] = useState<{ url: string; base64: string; mimeType: string } | null>(null);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isUrdu = profile.language === 'ur';
  const isRoman = profile.language === 'roman-ur';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const fullUrl = reader.result as string;
      const base64 = fullUrl.split(',')[1];
      setImageFile({
        url: fullUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
      });
      setResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async (customPrompt?: string) => {
    if (!imageFile || isLoading) return;
    const promptToUse = customPrompt || query;

    setIsLoading(true);
    setResult(null);
    try {
      const answer = await analyzeImage({
        base64: imageFile.base64,
        mimeType: imageFile.mimeType,
        query: promptToUse,
        profile,
      });
      setResult(answer);

      if (profile.autoSpeak) {
        speakText(answer, profile.language, profile.voice, profile.speechRate || 1.0);
      }
    } catch (e: any) {
      setResult(
        isUrdu
          ? 'معذرت، تصویر کا تجزیہ کرنے میں دشواری ہوئی ہے۔'
          : isRoman
          ? 'Image analysis mein masla hua hai. Dobara try karein.'
          : 'Failed to analyze the image. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!result) return;
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const quickActions = [
    {
      title: isUrdu ? 'مکمل تفصیل بیان کریں' : isRoman ? 'Describe image in detail' : 'Describe in detail',
      prompt: isUrdu ? 'اس تصویر میں کیا کیا دکھائی دے رہا ہے؟ مکمل تفصیل سے بیان کیجیے۔' : 'Describe everything visible in this image in detail.',
      icon: Eye,
    },
    {
      title: isUrdu ? 'تحریر پڑھیں (OCR)' : isRoman ? 'Read visible text' : 'Extract visible text',
      prompt: isUrdu ? 'اس تصویر میں لکھی ہوئی تمام تحریر (Text) نکال کر پڑھیں۔' : 'Read and transcribe all visible text in this image accurately.',
      icon: FileText,
    },
    {
      title: isUrdu ? 'اسکرین شاٹ کی وضاحت' : isRoman ? 'Explain screenshot' : 'Explain screenshot/chart',
      prompt: isUrdu ? 'اس اسکرین شاٹ، چارٹ یا دستاویز کو سمجھائیں اور اہم نکات بتائیں۔' : 'Explain what this screenshot or diagram represents and highlight key takeaways.',
      icon: HelpCircle,
    },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-4 space-y-6">
      {/* Upload Box */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        className="hidden"
      />

      {!imageFile ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[var(--urfi-border)] hover:border-[var(--urfi-accent)] rounded-3xl p-8 sm:p-10 text-center cursor-pointer bg-[var(--urfi-card)] transition-colors space-y-4 group"
        >
          <div className="w-16 h-16 rounded-full bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
            <Camera className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              {isUrdu ? 'تصویر منتخب کریں یا یہاں ڈراپ کریں' : isRoman ? 'Image select karein ya drop karein' : 'Select or drop an image'}
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] mt-1">
              JPG, PNG, WebP · Screenshots, documents, objects, photos
            </p>
          </div>
          <button
            type="button"
            className="min-h-[44px] px-5 py-2 rounded-xl font-semibold text-xs bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'فائل منتخب کریں' : 'Choose Image'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-5 sm:p-6 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-lg grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="relative rounded-2xl overflow-hidden max-h-[300px] border border-[var(--urfi-border)] flex items-center justify-center bg-[var(--urfi-surface)]">
              <img
                src={imageFile.url}
                alt="Uploaded"
                className="max-h-[300px] w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setImageFile(null);
                  setResult(null);
                }}
                className="absolute top-2 right-2 p-2 rounded-full bg-black/70 hover:bg-black text-white cursor-pointer"
                title="Remove"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)]">
                {isUrdu ? 'تصویر کے متعلق کیا جاننا چاہتے ہیں؟' : 'What would you like to ask?'}
              </h3>

              <div className="space-y-2">
                {quickActions.map((qa, i) => {
                  const Icon = qa.icon;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleAnalyze(qa.prompt)}
                      disabled={isLoading}
                      className="w-full min-h-[44px] text-left p-3 rounded-xl bg-[var(--urfi-surface)] hover:border-[var(--urfi-accent)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] transition-colors flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                    >
                      <Icon className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                      <span className="font-medium">{qa.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isUrdu ? 'اپنا مخصوص سوال پوچھیں...' : 'Ask your custom question...'}
                  className="flex-1 min-h-[44px] bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2 text-xs text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-accent)]"
                />
                <button
                  type="button"
                  onClick={() => handleAnalyze()}
                  disabled={isLoading || !query.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-all cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? '...' : isUrdu ? 'تجزیہ' : 'Ask'}
                </button>
              </div>
            </div>
          </div>

          {isLoading && (
            <div className="p-8 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-center space-y-3">
              <Sparkles className="w-7 h-7 mx-auto text-[var(--urfi-accent)] animate-spin" />
              <p className="text-xs text-[var(--urfi-text-muted)]">
                {isUrdu ? 'عرفی تصویر کا بغور جائزہ لے رہی ہے...' : isRoman ? 'Urfi tasveer ka tajziya kar rahi hai...' : 'Analyzing visible image details...'}
              </p>
            </div>
          )}

          {result && (
            <div className="p-5 sm:p-6 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-lg space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--urfi-border-subtle)] pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isUrdu ? 'عرفی کا بصری تجزیہ' : 'URFI Visual Analysis'}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakText(result, profile.language, profile.voice, profile.speechRate || 1.0)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                    title="Speak"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                    title="Copy"
                  >
                    {copied ? <Check className="w-4 h-4 text-[var(--urfi-accent)]" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="text-sm leading-relaxed text-[var(--urfi-text)] whitespace-pre-wrap">
                {result}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ImageUnderstandingView;
