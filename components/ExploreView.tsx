import React, { useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  BookOpen,
  CloudSun,
  Code2,
  Compass,
  Cpu,
  Download,
  FileText,
  Globe,
  GraduationCap,
  HardDrive,
  Image as ImageIcon,
  Languages,
  Newspaper,
  PenLine,
  Smartphone,
  StickyNote,
  Wand2,
} from 'lucide-react';
import {
  Alarm,
  MobileActionLog,
  PendingMobileAction,
  PermissionConsentMap,
  PermissionKey,
  QuickContact,
  Reminder,
  UserProfile,
} from '../types';
import { generateAiImage } from '../services/geminiService';
import { ImageUnderstandingView } from './ImageUnderstandingView';
import { DocumentAssistantView } from './DocumentAssistantView';
import { NewsView } from './NewsView';
import { WeatherView } from './WeatherView';
import { SmartControlDashboard } from './SmartControlDashboard';

export type ExploreTool =
  | 'hub'
  | 'smart-control'
  | 'image-gen'
  | 'image-analyze'
  | 'doc-assist'
  | 'news'
  | 'weather';

interface ExploreViewProps {
  profile: UserProfile;
  initialTool?: ExploreTool | null;
  onClearInitialTool?: () => void;
  onStartPromptInChat: (prompt: string, enableSearch?: boolean) => void;
  onOpenTasks: (tab: 'tasks' | 'alarms' | 'reminders') => void;
  onOpenNotes: () => void;
  onOpenDrive: () => void;
  contacts?: QuickContact[];
  alarms?: Alarm[];
  reminders?: Reminder[];
  permissionConsents?: PermissionConsentMap;
  actionLogs?: MobileActionLog[];
  onUpdatePermissionConsent?: (key: PermissionKey, granted: boolean) => void;
  onSaveQuickContact?: (contact: QuickContact) => void;
  onLogAction?: (log: MobileActionLog) => void;
  onRequestActionModal?: (action: PendingMobileAction) => void;
  onScheduleAlarm?: (alarm: Alarm) => void;
  onScheduleReminder?: (title: string, date: string, time: string) => void;
  onSummarizeNotifications?: (prompt: string) => void;
  onOpenSmartControl?: () => void;
}

const AI_ASSISTANTS = [
  {
    id: 'writing',
    title: 'AI Writing & Social Assistant',
    desc: 'YouTube titles & scripts, TikTok captions, descriptions, emails aur messages',
    prompt: 'AI Writing & Social Media Assistant: Mere liye ek dilkash YouTube/TikTok caption, description, ya professional message likh dein:\n',
    icon: PenLine,
    useSearch: false,
  },
  {
    id: 'translation',
    title: 'Translation Assistant',
    desc: 'Urdu, Roman Urdu, English, Hindi aur Sindhi mein qudrati tarjuma',
    prompt: 'Translation Assistant: Is text ko natural aur accurate Urdu/English mein translate kar dein:\n',
    icon: Languages,
    useSearch: false,
  },
  {
    id: 'study',
    title: 'Study Assistant',
    desc: 'Notes summarize karein, concepts samjhein aur exam prep karein',
    prompt: 'Study Assistant: Is topic ko simple misalon aur key bullet points ke saath samjhayein:\n',
    icon: GraduationCap,
    useSearch: false,
  },
  {
    id: 'coding',
    title: 'Coding Assistant',
    desc: 'Code likhein, errors debug karein aur architecture samjhein',
    prompt: 'Coding Assistant: Mujhe clean code, explanation aur best practices ke saath is programming masle mein madad karein:\n',
    icon: Code2,
    useSearch: false,
  },
  {
    id: 'knowledge',
    title: 'General Knowledge',
    desc: 'History, science, duniya aur rozmarrah ke sawalat ke accurate jawabat',
    prompt: 'General Knowledge: Is sawal ka clear, reliable aur mukammal jawab dein:\n',
    icon: BookOpen,
    useSearch: true,
  },
  {
    id: 'tech',
    title: 'Technology Help',
    desc: 'Android, software settings, AI tools aur tech troubleshooting',
    prompt: 'Technology Help: Is device ya software masle ka asaan step-by-step hal batayein:\n',
    icon: Cpu,
    useSearch: true,
  },
];

export const ExploreView: React.FC<ExploreViewProps> = ({
  profile,
  initialTool = null,
  onClearInitialTool,
  onStartPromptInChat,
  onOpenTasks,
  onOpenNotes,
  onOpenDrive,
  contacts = [],
  alarms = [],
  reminders = [],
  permissionConsents = {
    microphone: false,
    contacts: false,
    notifications_read: false,
    notifications_post: false,
    phone_calls: false,
    app_launcher: false,
  },
  actionLogs = [],
  onUpdatePermissionConsent = () => {},
  onSaveQuickContact = () => {},
  onLogAction = () => {},
  onRequestActionModal = () => {},
  onScheduleAlarm = () => {},
  onScheduleReminder = () => {},
  onSummarizeNotifications = () => {},
  onOpenSmartControl,
}) => {
  const [activeTool, setActiveTool] = useState<ExploreTool>(initialTool || 'hub');
  const [imgPrompt, setImgPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generatedImages, setGeneratedImages] = useState<Array<{ url: string; prompt: string }>>([]);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialTool) {
      setActiveTool(initialTool);
      onClearInitialTool?.();
    }
  }, [initialTool, onClearInitialTool]);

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
      'smart-control': 'Smart Device Control',
      'image-gen': 'AI Image Studio',
      'image-analyze': 'Image Understanding',
      'doc-assist': 'Document Analysis',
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
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--urfi-accent)]" />
              <span>Explore AI</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--urfi-text)]">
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
                  <label className="text-xs font-semibold text-[var(--urfi-accent)]">
                    Describe the image you want URFI to create
                  </label>
                  <textarea
                    rows={3}
                    value={imgPrompt}
                    onChange={(e) => setImgPrompt(e.target.value)}
                    placeholder="e.g. Clean minimalist workspace on a rainy evening, warm desk lamp lighting..."
                    className="w-full rounded-2xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] p-3 text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-accent)] resize-none"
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
                            ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                            : 'bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)] border-[var(--urfi-border)]'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={!imgPrompt.trim() || imgLoading}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>{imgLoading ? 'Creating…' : 'Generate Image'}</span>
                  </button>
                </div>

                {imgError && <p className="text-xs text-rose-400">{imgError}</p>}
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
                          className="p-2 rounded-lg bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] hover:opacity-90 shrink-0"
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

          {activeTool === 'smart-control' && (
            <SmartControlDashboard
              contacts={contacts}
              alarms={alarms}
              reminders={reminders}
              permissionConsents={permissionConsents}
              actionLogs={actionLogs}
              onUpdatePermissionConsent={onUpdatePermissionConsent}
              onSaveQuickContact={onSaveQuickContact}
              onLogAction={onLogAction}
              onRequestActionModal={onRequestActionModal}
              onScheduleAlarm={onScheduleAlarm}
              onScheduleReminder={onScheduleReminder}
              onOpenTasksModal={onOpenTasks}
              onSummarizeNotifications={onSummarizeNotifications}
            />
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
      <div className="max-w-5xl mx-auto space-y-6 pb-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]">
            Explore AI
          </h1>
          <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)]">
            Smart Android device control, specialized AI assistants, aur productivity tools.
          </p>
        </div>

        {/* Highlighted Smart Android Device Control Hub */}
        <button
          type="button"
          onClick={() => {
            if (onOpenSmartControl) onOpenSmartControl();
            else setActiveTool('smart-control');
          }}
          className="w-full p-4 sm:p-5 rounded-3xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-accent)]/40 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5 text-[var(--urfi-accent)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-[var(--urfi-text)]">
                Smart Android Device Control
              </h2>
              <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5 truncate">
                Apps, Calls, WhatsApp, Alarms, Privacy Notifications, Flashlight, Volume &amp; Google Maps
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold shrink-0">
            Open
          </span>
        </button>

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)]">
            Vision, Documents &amp; Media
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setActiveTool('image-analyze')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-accent-soft)] flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-[var(--urfi-accent)]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">Image Understanding</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Photos aur screenshots se text aur tafseel samjhein
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('doc-assist')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-accent-soft)] flex items-center justify-center">
                <FileText className="w-5 h-5 text-[var(--urfi-accent)]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">Document Analysis</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Files upload karke summary aur key action points nikalein
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('image-gen')}
              className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2.5 transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--urfi-accent-soft)] flex items-center justify-center">
                <Wand2 className="w-5 h-5 text-[var(--urfi-accent)]" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[var(--urfi-text)]">AI Image Generator</h3>
                <p className="text-xs text-[var(--urfi-text-muted)] mt-0.5">
                  Text description se clean high-resolution images banayein
                </p>
              </div>
            </button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)]">
            AI Assistants
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {AI_ASSISTANTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onStartPromptInChat(item.prompt, item.useSearch)}
                  className="p-4 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                      <span className="text-sm font-semibold text-[var(--urfi-text)]">
                        {item.title}
                      </span>
                    </div>
                    {item.useSearch && <Globe className="w-3.5 h-3.5 text-[var(--urfi-text-muted)]" />}
                  </div>
                  <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
                    {item.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)]">
            Personal Workspace &amp; Live Feeds
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onOpenTasks('alarms')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 cursor-pointer"
            >
              <AlarmClock className="w-4 h-4 text-[var(--urfi-accent)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Tasks, Alarms &amp; Reminders</p>
            </button>

            <button
              type="button"
              onClick={onOpenNotes}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 cursor-pointer"
            >
              <StickyNote className="w-4 h-4 text-[var(--urfi-accent)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Saved Notes</p>
            </button>

            <button
              type="button"
              onClick={onOpenDrive}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 cursor-pointer"
            >
              <HardDrive className="w-4 h-4 text-[var(--urfi-accent)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Google Drive</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('weather')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 cursor-pointer"
            >
              <CloudSun className="w-4 h-4 text-[var(--urfi-accent)]" />
              <p className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">Weather</p>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('news')}
              className="p-3.5 rounded-2xl bg-[var(--urfi-card)] hover:bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)] text-left space-y-2 cursor-pointer col-span-2 sm:col-span-4"
            >
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[var(--urfi-accent)]" />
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
