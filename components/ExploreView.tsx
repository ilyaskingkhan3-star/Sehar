import React, { useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  BookOpen,
  CloudSun,
  Compass,
  Cpu,
  Download,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Languages,
  Newspaper,
  PenLine,
  Sparkles,
  StickyNote,
  Wand2,
} from 'lucide-react';
import { UserProfile } from '../types';
import { generateAiImage } from '../services/geminiService';
import { ImageUnderstandingView } from './ImageUnderstandingView';
import { DocumentAssistantView } from './DocumentAssistantView';
import { NewsView } from './NewsView';
import { WeatherView } from './WeatherView';

interface ExploreViewProps {
  profile: UserProfile;
  onStartPromptInChat: (prompt: string, enableSearch?: boolean) => void;
  onOpenTasks: (tab: 'tasks' | 'alarms') => void;
  onOpenNotes: () => void;
  onOpenDrive: () => void;
}

type ExploreTool = 'hub' | 'image-gen' | 'image-analyze' | 'doc-assist' | 'news' | 'weather';

const PROMPT_PACKS = [
  {
    title: 'Ask Anything',
    desc: 'Rozmarrah ya mushkil sawal asaan Roman Urdu mein poochein',
    prompt: '',
    icon: Compass,
  },
  {
    title: 'Translate Text',
    desc: 'Urdu, English, Hindi ya Sindhi mein qudrati tarjuma',
    prompt: 'Is text ko natural Urdu aur English mein translate kar dein:\n',
    icon: Languages,
  },
  {
    title: 'Write Something',
    desc: 'Application, email, message ya Shayari likhwain',
    prompt: 'Mere liye ek clean aur polite message/letter likh dein:\n',
    icon: PenLine,
  },
  {
    title: 'Explain Anything',
    desc: 'Kisi bhi mushkil topic ko simple misalon se samjhein',
    prompt: 'Is topic ko bilkul simple alfaz aur examples ke saath samjhayein:\n',
    icon: BookOpen,
  },
  {
    title: 'Help Me',
    desc: 'Daily planning, productivity ya faislay mein madad',
    prompt: 'Mujhe is kaam ka ek practical step-by-step plan bana dein:\n',
    icon: Sparkles,
  },
  {
    title: 'Technology',
    desc: 'Coding, mobile gadgets, AI aur software troubleshooting',
    prompt: 'Technology aur coding ke is sawal mein meri madad karein:\n',
    icon: Cpu,
  },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  profile,
  onStartPromptInChat,
  onOpenTasks,
  onOpenNotes,
  onOpenDrive,
}) => {
  const [activeTool, setActiveTool] = useState<ExploreTool>('hub');
  const [imgPrompt, setImgPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generatedImages, setGeneratedImages] = useState<Array<{ url: string; prompt: string }>>([]);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgPrompt.trim() || imgLoading) return;
    setImgLoading(true);
    setImgError(null);
    try {
      const url = await generateAiImage(imgPrompt.trim(), { aspectRatio });
      setGeneratedImages((prev) => [{ url, prompt: imgPrompt.trim() }, ...prev]);
      setImgPrompt('');
    } catch (err: any) {
      setImgError(err?.message || 'Image generate karne mein masla aya.');
    } finally {
      setImgLoading(false);
    }
  };

  if (activeTool !== 'hub') {
    const toolTitles: Record<Exclude<ExploreTool, 'hub'>, string> = {
      'image-gen': 'AI Image Studio',
      'image-analyze': 'Image Understanding',
      'doc-assist': 'Document Assistant',
      news: 'Pakistan & Tech News',
      weather: 'Weather Forecast',
    };

    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
        <div className="max-w-4xl mx-auto space-y-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTool('hub')}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--urfi-gold)]" />
              <span>Explore AI</span>
            </button>
            <h1
              className="text-xl sm:text-2xl font-semibold text-[var(--urfi-text)]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              {toolTitles[activeTool]}
            </h1>
          </div>

          {activeTool === 'image-gen' && (
            <div className="space-y-5">
              <form
                onSubmit={handleGenerateImage}
                className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4"
              >
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--urfi-gold)]">
                    Describe the image you want URFI to create
                  </label>
                  <textarea
                    rows={3}
                    value={imgPrompt}
                    onChange={(e) => setImgPrompt(e.target.value)}
                    placeholder="e.g. Peaceful mountain cabin at golden sunset, warm cinematic lighting..."
                    className="w-full rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] p-3 text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-gold)] resize-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {['1:1', '4:3', '16:9', '9:16'].map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-mono border cursor-pointer transition-colors ${
                          aspectRatio === ratio
                            ? 'bg-[var(--urfi-gold)] text-[#111114] border-[var(--urfi-gold)] font-semibold'
                            : 'bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)] border-[var(--urfi-border-subtle)]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={!imgPrompt.trim() || imgLoading}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>{imgLoading ? 'Creating…' : 'Generate Image'}</span>
                  </button>
                </div>

                {imgError && (
                  <p className="text-xs text-rose-400">{imgError}</p>
                )}
              </form>

              {generatedImages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {generatedImages.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl overflow-hidden bg-[var(--urfi-card)] border border-[var(--urfi-border)]"
                    >
                      <img
                        src={item.url}
                        alt={item.prompt}
                        className="w-full aspect-square object-cover"
                      />
                      <div className="p-3 flex items-center justify-between gap-2">
                        <p className="text-xs text-[var(--urfi-text-muted)] line-clamp-1">
                          {item.prompt}
                        </p>
                        <a
                          href={item.url}
                          download={`urfi-image-${idx + 1}.png`}
                          className="p-2 rounded-lg bg-[var(--urfi-olive)] text-[#F5F0E8] hover:opacity-90 shrink-0"
                          title="Download image"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTool === 'image-analyze' && <ImageUnderstandingView profile={profile} />}
          {activeTool === 'doc-assist' && <DocumentAssistantView profile={profile} />}
          {activeTool === 'news' && <NewsView profile={profile} />}
          {activeTool === 'weather' && <WeatherView profile={profile} />}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1
            className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Explore AI
          </h1>
          <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)]">
            URFI ke smart AI tools, image studio, document analysis aur daily workspace.
          </p>
        </div>

        {/* Core AI Capabilities */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-gold)]">
            AI Tools &amp; Studio
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveTool('image-gen')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-olive)] flex items-center justify-center">
                <Wand2 className="w-5 h-5 text-[#D6B779]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">AI Image Generator</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Text description se high-quality tasveerein banayein
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('image-analyze')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-olive)] flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[#D6B779]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">Image Understanding</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Screenshots aur photos se text aur details samjhein
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('doc-assist')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-olive)] flex items-center justify-center">
                <FileText className="w-5 h-5 text-[#D6B779]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">Document Assistant</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Files upload karke summary aur action items nikalein
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Smart Prompt Starters */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-gold)]">
            Smart Conversation Starters
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PROMPT_PACKS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onStartPromptInChat(item.prompt, item.title === 'Technology')}
                  className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] hover:border-[var(--urfi-border)] text-left space-y-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[var(--urfi-gold)] shrink-0" />
                    <span className="text-sm font-semibold text-[var(--urfi-text)]">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Personal Workspace & Live Feeds */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-gold)]">
            Personal Workspace &amp; Utilities
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onOpenTasks('alarms')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] text-left space-y-2 cursor-pointer"
            >
              <AlarmClock className="w-4 h-4 text-[var(--urfi-gold)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Tasks &amp; Alarms</p>
            </button>

            <button
              type="button"
              onClick={onOpenNotes}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] text-left space-y-2 cursor-pointer"
            >
              <StickyNote className="w-4 h-4 text-[var(--urfi-gold)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Saved Notes</p>
            </button>

            <button
              type="button"
              onClick={onOpenDrive}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] text-left space-y-2 cursor-pointer"
            >
              <HardDrive className="w-4 h-4 text-[var(--urfi-gold)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Google Drive</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('weather')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] text-left space-y-2 cursor-pointer"
            >
              <CloudSun className="w-4 h-4 text-[var(--urfi-gold)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Weather</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('news')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border-subtle)] text-left space-y-2 cursor-pointer col-span-2 sm:col-span-4"
            >
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[var(--urfi-gold)]" />
                <span className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">
                  Pakistan, Technology &amp; World News Digest
                </span>
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ExploreView;
