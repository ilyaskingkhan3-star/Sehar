import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Brain,
  Camera,
  Check,
  Edit3,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  Lock,
  MessageSquareHeart,
  Mic,
  MicOff,
  Palette,
  Plus,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppearanceMode,
  ChatBackgroundStyle,
  ChatFontSize,
  ChatScriptMode,
  ConversationStyle,
  LiveTransportMode,
  MobileActionLog,
  Note,
  PermissionConsentMap,
  PermissionKey,
  QuickContact,
  ResponseLength,
  Task,
  UserLanguage,
  UserProfile,
  WakeWordConfig,
} from '../types';
import { DEFAULT_THEME, PORTRAIT_THEME_PHOTOS, THEMES, ThemeId } from '../services/theme';
import {
  MemoryItem,
  clearMemories,
  getMemories,
  isMemoryEnabled,
  saveMemories,
  setMemoryEnabled,
} from '../services/memoryService';
import {
  hasPasscodeConfigured,
  isAppLockEnabled,
  savePasscode,
  setAppLockEnabled,
} from '../services/securityService';
import { requestAlarmNotificationPermission } from '../services/alarmService';
import { BackupRestoreSection } from './BackupRestoreSection';
import { PermissionsSettingsSection } from './PermissionsSettingsSection';
import { VoiceSelectionSection } from './VoiceSelectionSection';
import { ttsEngine } from '../services/ttsEngine';
import { sfxEngine } from '../services/soundEffectsService';
import { FeedbackEntry, getStoredFeedback, saveStoredFeedback } from '../services/storage';

export type SettingsSectionTarget = 'profile' | 'appearance' | 'permissions' | 'help' | 'about';

interface SettingsPageProps {
  profile: UserProfile;
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  portraitSelection: string;
  conversationsCount: number;
  initialSection?: SettingsSectionTarget | null;
  onClearInitialSection?: () => void;
  onPortraitSelectionChange: (id: string) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onClearAllConversations: () => void;
  onDeleteAllUserData: () => void;
  onLockAppNow: () => void;
  notes: Note[];
  tasks: Task[];
  onRestoreData: (notes: Note[], tasks: Task[], mode: 'merge' | 'replace') => void;
  onOpenDriveModal: () => void;
  permissionConsents: PermissionConsentMap;
  onUpdatePermissionConsent: (key: PermissionKey, granted: boolean) => void;
  quickContacts: QuickContact[];
  onSaveQuickContact: (contact: QuickContact) => void;
  onDeleteQuickContact: (id: string) => void;
  actionLogs: MobileActionLog[];
  onUpdateActionLog?: (id: string, patch: Partial<MobileActionLog>) => void;
  wakeWordStatus: string;
  onChangeWakeWordConfig: (next: WakeWordConfig) => void;
}

const ACCENT_SWATCHES = [
  { label: 'Emerald', hex: '#10A37F' },
  { label: 'Royal Gold', hex: '#D4AF37' },
  { label: 'Royal Sky', hex: '#38BDF8' },
  { label: 'Cyan Pulse', hex: '#06B6D4' },
  { label: 'Warm Amber', hex: '#F59E0B' },
  { label: 'Soft Rose', hex: '#F43F5E' },
];

const FEATURED_THEMES: ThemeId[] = [
  'ilyas-cyber',
  'deep-black-emerald',
  'navy-gold',
  'dynamic-mood',
  'neural-aurora',
  'light',
];

const CHAT_BACKGROUNDS: Array<{ id: ChatBackgroundStyle; label: string; preview: string }> = [
  { id: 'obsidian', label: 'Pure Deep Black', preview: '#050507' },
  { id: 'chatgpt-clean', label: 'Minimal Dark', preview: '#0B0D12' },
  { id: 'slate-minimal', label: 'Midnight Sapphire', preview: '#070E20' },
  { id: 'gold-glow', label: 'Royal Gold Aura', preview: 'radial-gradient(circle at top, rgba(212, 175, 55, 0.35), #0B132B)' },
];

const LANGUAGE_OPTIONS: Array<{ id: UserLanguage; label: string; native: string }> = [
  { id: 'roman-ur', label: 'Roman Urdu', native: 'Asaan Urdu' },
  { id: 'ur', label: 'Urdu', native: 'اردو' },
  { id: 'en', label: 'English', native: 'English' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { id: 'sd', label: 'Sindhi', native: 'سنڌي' },
  { id: 'ps', label: 'Pashto', native: 'پښتو' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  currentTheme,
  onSelectTheme,
  portraitSelection,
  conversationsCount,
  initialSection,
  onClearInitialSection,
  onPortraitSelectionChange,
  onUpdateProfile,
  onClearAllConversations,
  onDeleteAllUserData,
  onLockAppNow,
  notes,
  tasks,
  onRestoreData,
  onOpenDriveModal,
  permissionConsents,
  onUpdatePermissionConsent,
  quickContacts,
  onSaveQuickContact,
  onDeleteQuickContact,
  actionLogs,
  onUpdateActionLog,
  wakeWordStatus,
  onChangeWakeWordConfig,
}) => {
  const [memories, setMemories] = useState<MemoryItem[]>(() => getMemories());
  const [memoryOn, setMemoryOn] = useState<boolean>(() => profile.memoryEnabled ?? isMemoryEnabled());
  const [newMemoryText, setNewMemoryText] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryDraft, setEditingMemoryDraft] = useState('');
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>([]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name || 'Ilyas');
  const [nicknameDraft, setNicknameDraft] = useState(profile.nickname || 'Khan');
  const [topicsDraft, setTopicsDraft] = useState((profile.favoriteTopics || []).join(', '));
  const [customInstructionsDraft, setCustomInstructionsDraft] = useState(
    profile.customInstructions || ''
  );

  const [appLockOn, setAppLockOn] = useState<boolean>(() => isAppLockEnabled());
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean>(() => hasPasscodeConfigured());
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [confirmClearMemory, setConfirmClearMemory] = useState(false);
  const [confirmClearSessions, setConfirmClearSessions] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // General: Feedback
  const [feedbackType, setFeedbackType] = useState<FeedbackEntry['rating']>('helpful');
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackList, setFeedbackList] = useState<FeedbackEntry[]>(() => getStoredFeedback());

  const avatarFileRef = useRef<HTMLInputElement>(null);
  const profileSectionRef = useRef<HTMLElement>(null);
  const appearanceSectionRef = useRef<HTMLElement>(null);
  const permissionsSectionRef = useRef<HTMLElement>(null);
  const privacySectionRef = useRef<HTMLElement>(null);
  const helpSectionRef = useRef<HTMLElement>(null);
  const aboutSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!initialSection) return;
    const refMap: Record<SettingsSectionTarget, React.RefObject<HTMLElement | null>> = {
      profile: profileSectionRef,
      appearance: appearanceSectionRef,
      permissions: permissionsSectionRef,
      help: helpSectionRef,
      about: aboutSectionRef,
    };
    const targetRef = refMap[initialSection];
    const timer = setTimeout(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onClearInitialSection?.();
    }, 60);
    return () => clearTimeout(timer);
  }, [initialSection, onClearInitialSection]);

  const notifySaved = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner((prev) => (prev === msg ? null : prev)), 2500);
  };

  const patchProfile = (partial: Partial<UserProfile>, toastMsg?: string) => {
    const updated: UserProfile = {
      ...profile,
      ...partial,
      notificationPrefs: {
        alarms: profile.notificationPrefs?.alarms ?? true,
        reminders: profile.notificationPrefs?.reminders ?? true,
        assistant: profile.notificationPrefs?.assistant ?? true,
        ...(partial.notificationPrefs || {}),
      },
    };
    onUpdateProfile(updated);
    if (toastMsg) notifySaved(toastMsg);
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      if (url) {
        patchProfile({ avatarUrl: url }, 'Profile picture update ho gayi hai.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveProfileDetails = (e: React.FormEvent) => {
    e.preventDefault();
    patchProfile(
      {
        name: nameDraft.trim() || 'Ilyas',
        nickname: nicknameDraft.trim() || 'Khan',
        favoriteTopics: topicsDraft
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      },
      'Profile details mehfooz ho gayi hain.'
    );
    setEditingProfile(false);
  };

  const handleToggleMemory = () => {
    const next = !memoryOn;
    setMemoryOn(next);
    setMemoryEnabled(next);
    patchProfile({ memoryEnabled: next }, next ? 'Memory enable ho gayi.' : 'Memory disable ho gayi.');
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryText.trim()) return;
    const next: MemoryItem[] = [
      { id: `mem-${Date.now()}`, text: newMemoryText.trim(), createdAt: Date.now() },
      ...memories,
    ];
    setMemories(next);
    saveMemories(next);
    setNewMemoryText('');
  };

  const handleSaveMemoryEdit = () => {
    if (!editingMemoryId || !editingMemoryDraft.trim()) return;
    const next = memories.map((m) =>
      m.id === editingMemoryId ? { ...m, text: editingMemoryDraft.trim() } : m
    );
    setMemories(next);
    saveMemories(next);
    setEditingMemoryId(null);
    setEditingMemoryDraft('');
  };

  const handleDeleteMemory = (id: string) => {
    const next = memories.filter((m) => m.id !== id);
    setMemories(next);
    saveMemories(next);
    setSelectedMemoryIds((prev) => prev.filter((item) => item !== id));
  };

  const handleToggleMemorySelect = (id: string) => {
    setSelectedMemoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDeleteSelectedMemories = () => {
    if (selectedMemoryIds.length === 0) return;
    const selectedSet = new Set(selectedMemoryIds);
    const next = memories.filter((m) => !selectedSet.has(m.id));
    setMemories(next);
    saveMemories(next);
    setSelectedMemoryIds([]);
    notifySaved('Selected memories delete ho gayi hain.');
  };

  const handleClearMemoryConfirmed = () => {
    clearMemories();
    setMemories([]);
    setSelectedMemoryIds([]);
    setConfirmClearMemory(false);
    notifySaved('Saved personal memory clear kar di gayi.');
  };

  const handleToggleAppLock = () => {
    if (!appLockOn && !passcodeConfigured) {
      setPasswordModalOpen(true);
      return;
    }
    const next = !appLockOn;
    setAppLockOn(next);
    setAppLockEnabled(next);
    patchProfile({ appLockEnabled: next }, next ? 'App Lock activate ho gaya.' : 'App Lock band ho gaya.');
  };

  const handleSavePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (pinInput.trim().length < 4) {
      setPinError('Kam az kam 4 characters ya digits likhein.');
      return;
    }
    if (pinInput.trim() !== pinConfirm.trim()) {
      setPinError('Dono passwords match nahi kar rahe.');
      return;
    }
    try {
      await savePasscode(pinInput.trim());
      setPasscodeConfigured(true);
      setAppLockOn(true);
      setAppLockEnabled(true);
      patchProfile({ appLockEnabled: true }, 'App Lock password set ho gaya.');
      setPasswordModalOpen(false);
      setPinInput('');
      setPinConfirm('');
    } catch (err: any) {
      setPinError(err?.message || 'Password save nahi ho saka.');
    }
  };

  const handleToggleNotifications = async () => {
    const next = !(profile.notificationsEnabled ?? true);
    if (next) {
      const perm = await requestAlarmNotificationPermission();
      setNotificationPermission(perm);
    }
    patchProfile({ notificationsEnabled: next });
  };

  const handleSendFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim()) return;
    const updated = saveStoredFeedback({ rating: feedbackType, message: feedbackText.trim() });
    setFeedbackList(updated);
    setFeedbackText('');
    notifySaved('Shukriya! Aapka feedback mehfooz kar liya gaya hai.');
  };

  const activeAvatar = profile.avatarUrl || PORTRAIT_THEME_PHOTOS[0].url;

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-4xl mx-auto space-y-6 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]">
              Settings &amp; Profile
            </h1>
            <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)]">
              Profile, appearance, language, AI personality, memory, privacy aur general controls.
            </p>
          </div>
          {statusBanner && (
            <div className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-xs font-medium text-[var(--urfi-text)]">
              {statusBanner}
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 1. PROFILE & ACCOUNT INFORMATION                                  */}
        {/* ================================================================= */}
        <section
          ref={profileSectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={activeAvatar}
                  alt={profile.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-[50%_18%] border-2 border-[var(--urfi-accent)]"
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] flex items-center justify-center shadow cursor-pointer"
                  title="Change profile photo"
                  aria-label="Change profile photo"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleAvatarUpload}
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-[var(--urfi-text)]">
                    {profile.name || 'Ilyas'}
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] text-[11px] font-medium">
                    {profile.nickname || 'Khan'}
                  </span>
                </div>
                <p className="text-xs text-[var(--urfi-text-muted)]">
                  Owner Account · Personal Companion: URFI (Female Only)
                </p>
                <p className="text-[11px] text-[var(--urfi-accent)]">
                  Topics: {(profile.favoriteTopics || []).join(', ') || 'General'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>{editingProfile ? 'Close Editor' : 'Edit Profile'}</span>
              </button>
              <button
                type="button"
                onClick={() => permissionsSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>Permissions &amp; Bridge</span>
              </button>
              <button
                type="button"
                onClick={() => privacySectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>Privacy Settings</span>
              </button>
            </div>
          </div>

          {/* Account Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div className="p-3 rounded-xl bg-[var(--urfi-surface)]">
              <span className="text-[11px] text-[var(--urfi-text-muted)] block">Account Status</span>
              <span className="text-xs font-semibold text-[var(--urfi-text)]">Verified Owner ({profile.name || 'Ilyas'})</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--urfi-surface)]">
              <span className="text-[11px] text-[var(--urfi-text-muted)] block">Active Sessions</span>
              <span className="text-xs font-semibold text-[var(--urfi-text)]">{conversationsCount} Saved Chats</span>
            </div>
            <div className="p-3 rounded-xl bg-[var(--urfi-surface)] col-span-2 sm:col-span-1">
              <span className="text-[11px] text-[var(--urfi-text-muted)] block">Memory Engine</span>
              <span className="text-xs font-semibold text-[var(--urfi-accent)]">
                {memoryOn ? `${memories.length} items active` : 'Paused'}
              </span>
            </div>
          </div>

          {/* Portrait Selection */}
          <div className="space-y-2 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <p className="text-xs font-medium text-[var(--urfi-text-muted)]">
              URFI Assistant Portrait
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {PORTRAIT_THEME_PHOTOS.map((photo) => {
                const selected = portraitSelection === photo.id || activeAvatar === photo.url;
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      onPortraitSelectionChange(photo.id);
                      patchProfile({ avatarUrl: photo.url }, `Portrait "${photo.label}" select ho gaya.`);
                    }}
                    className={`flex items-center gap-2 pr-3 pl-1.5 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--urfi-accent)] bg-[var(--urfi-accent-soft)] text-[var(--urfi-text)] font-medium'
                        : 'border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={photo.label}
                      className="w-7 h-7 rounded-lg object-cover object-[50%_18%]"
                    />
                    <span>{photo.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {editingProfile && (
            <form
              onSubmit={handleSaveProfileDetails}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[var(--urfi-border-subtle)]"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1">
                  Owner Name
                </label>
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1">
                  Nickname
                </label>
                <input
                  type="text"
                  value={nicknameDraft}
                  onChange={(e) => setNicknameDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1">
                  Personal Preferences &amp; Favorite Topics (comma separated)
                </label>
                <input
                  type="text"
                  value={topicsDraft}
                  onChange={(e) => setTopicsDraft(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </form>
          )}
        </section>

        {/* ================================================================= */}
        {/* 2. APPEARANCE                                                     */}
        {/* ================================================================= */}
        <section
          ref={appearanceSectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <Palette className="w-4 h-4 text-[var(--urfi-accent)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">Appearance</h2>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Theme Preset
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {FEATURED_THEMES.map((tid) => {
                const cfg = THEMES[tid] || THEMES[DEFAULT_THEME];
                const active = currentTheme === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      onSelectTheme(tid);
                      patchProfile(
                        {
                          theme: tid,
                          accentColor: cfg.primaryColor,
                          appearanceMode: cfg.isLight ? 'light' : 'dark',
                        },
                        `Theme "${cfg.name}" apply ho gaya.`
                      );
                    }}
                    className={`p-3 rounded-2xl border text-left space-y-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--urfi-accent)] bg-[var(--urfi-accent-soft)] text-[var(--urfi-text)]'
                        : 'border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--urfi-text)] truncate">
                        {cfg.name}
                      </span>
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: cfg.primaryColor }}
                      />
                    </div>
                    <p className="text-[10px] opacity-80 truncate">{cfg.badge}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Appearance Mode
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'dark', label: 'Deep Dark' },
                  { id: 'light', label: 'Crisp Light' },
                  { id: 'system', label: 'System Auto' },
                ] as Array<{ id: AppearanceMode; label: string }>
              ).map((m) => {
                const active = (profile.appearanceMode || 'dark') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => patchProfile({ appearanceMode: m.id }, `${m.label} apply ho gaya.`)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--urfi-accent)] border-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = (profile.accentColor || '#10A37F').toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() =>
                      patchProfile(
                        { accentColor: swatch.hex },
                        `Accent color ${swatch.label} set ho gaya.`
                      )
                    }
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                      active
                        ? 'border-[var(--urfi-accent)] bg-[var(--urfi-surface)] text-[var(--urfi-text)] font-semibold'
                        : 'border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{swatch.label}</span>
                  </button>
                );
              })}
              <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer">
                <input
                  type="color"
                  value={profile.accentColor || '#10A37F'}
                  onChange={(e) => patchProfile({ accentColor: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Chat Appearance
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CHAT_BACKGROUNDS.map((bg) => {
                const active = (profile.chatBackground || 'obsidian') === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() =>
                      patchProfile({ chatBackground: bg.id }, `Chat appearance "${bg.label}" set ho gaya.`)
                    }
                    className={`p-2.5 rounded-xl border text-left space-y-2 cursor-pointer ${
                      active
                        ? 'border-[var(--urfi-accent)] bg-[var(--urfi-accent-soft)] text-[var(--urfi-text)]'
                        : 'border-[var(--urfi-border)] bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <div
                      className="w-full h-7 rounded-lg border border-white/15"
                      style={{ background: bg.preview }}
                    />
                    <span className="block text-[11px] font-medium truncate">{bg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
                Font Size
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['small', 'medium', 'large'] as ChatFontSize[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => patchProfile({ fontSize: sz }, `Font size "${sz}" set ho gaya.`)}
                    className={`min-h-[40px] rounded-xl border text-xs font-medium capitalize cursor-pointer ${
                      (profile.fontSize || 'medium') === sz
                        ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
                Urdu Script Preference
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'roman', label: 'Roman Urdu' },
                    { id: 'nastaliq', label: 'Urdu (نستعلیق)' },
                  ] as Array<{ id: ChatScriptMode; label: string }>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => patchProfile({ chatScriptMode: s.id })}
                    className={`min-h-[40px] rounded-xl border text-xs font-medium cursor-pointer ${
                      (profile.chatScriptMode || 'roman') === s.id
                        ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 3. LANGUAGE & VOICE (PAKISTANI FEMALE VOICE ONLY)                 */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-[var(--urfi-accent)]" />
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">Language &amp; Female Voice</h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-[11px] font-medium text-[var(--urfi-accent)]">
              Female Voice Only
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = profile.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => patchProfile({ language: lang.id }, `Language ${lang.label} select ho gayi.`)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--urfi-accent)] border-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{lang.label}</p>
                  <p className="text-[11px] opacity-85 mt-0.5 truncate">{lang.native}</p>
                </button>
              );
            })}
          </div>

          {/* Speech Speed + Auto-Speak + Continuous Call + Sci-Fi SFX */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-2">
              <label className="block text-xs font-medium text-[var(--urfi-text-muted)]">
                Speech Speed: {(profile.speechRate || 0.94).toFixed(2)}x
              </label>
              <div className="flex items-center gap-2.5">
                <Volume2 className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.02"
                  value={profile.speechRate || 0.94}
                  onChange={(e) => {
                    const rate = parseFloat(e.target.value);
                    ttsEngine.setSpeechRate(rate);
                    patchProfile({ speechRate: rate });
                  }}
                  className="flex-1 accent-[var(--urfi-accent)] cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)]">
              <div>
                <p className="text-xs font-medium text-[var(--urfi-text)]">Auto-Speak Chat Replies</p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">Jawab aane par awaaz sunayein</p>
              </div>
              <button
                type="button"
                aria-pressed={Boolean(profile.autoSpeak)}
                onClick={() => patchProfile({ autoSpeak: !(profile.autoSpeak ?? false) })}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.autoSpeak ? 'bg-[var(--urfi-accent)]' : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Auto-Speak"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.autoSpeak ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)]">
              <div>
                <p className="text-xs font-medium text-[var(--urfi-text)]">Continuous Voice Call</p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">Jawab ke baad khud sunna shuru karein</p>
              </div>
              <button
                type="button"
                aria-pressed={profile.handsFreeContinuous ?? true}
                onClick={() =>
                  patchProfile({ handsFreeContinuous: !(profile.handsFreeContinuous ?? true) })
                }
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.handsFreeContinuous ?? true
                    ? 'bg-[var(--urfi-accent)]'
                    : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Continuous Voice Call"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.handsFreeContinuous ?? true ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)]">
              <div>
                <p className="text-xs font-medium text-[var(--urfi-text)]">Sci-Fi Sound Effects</p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">Button tap aur Live Voice start/stop tones</p>
              </div>
              <button
                type="button"
                data-sfx="none"
                aria-pressed={profile.soundEffectsEnabled ?? true}
                onClick={() => {
                  const next = !(profile.soundEffectsEnabled ?? true);
                  if (next) {
                    sfxEngine.setEnabled(true);
                    sfxEngine.playToggleTap(true);
                  } else {
                    sfxEngine.playToggleTap(false);
                    sfxEngine.setEnabled(false);
                  }
                  patchProfile({ soundEffectsEnabled: next });
                }}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.soundEffectsEnabled ?? true
                    ? 'bg-[var(--urfi-accent)]'
                    : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Sci-Fi Sound Effects"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.soundEffectsEnabled ?? true ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Live Voice Audio Transport Mode */}
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[var(--urfi-text)]">Live Voice Audio Mode</p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">
                  Real-time duplex streaming for instant replies, ya turn-based HD TTS
                </p>
              </div>
              <span className="text-[11px] font-medium text-[var(--urfi-accent)] shrink-0">
                {(profile.liveTransportMode || 'duplex-auto') === 'duplex-auto' ? 'Duplex Live' : 'HD Turn'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(
                [
                  {
                    id: 'duplex-auto' as LiveTransportMode,
                    label: 'Real-Time Duplex (Recommended)',
                    sub: 'Instant two-way audio + auto fallback',
                  },
                  {
                    id: 'hd-turn' as LiveTransportMode,
                    label: 'HD Turn-Based Studio',
                    sub: 'Speech capture + mastered Gemini TTS',
                  },
                ]
              ).map((opt) => {
                const active = (profile.liveTransportMode || 'duplex-auto') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      patchProfile(
                        { liveTransportMode: opt.id },
                        `Live Voice mode "${opt.label}" active ho gaya.`
                      )
                    }
                    className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                        : 'bg-[var(--urfi-card)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[var(--urfi-text)]">{opt.label}</p>
                    <p className="text-[11px] opacity-80 mt-0.5">{opt.sub}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--urfi-border-subtle)]">
            <VoiceSelectionSection
              selectedVoice={profile.voice || 'Sulafat'}
              onSelectVoice={(voiceName) => {
                ttsEngine.setVoice(voiceName);
                patchProfile({ voice: voiceName }, `Female voice "${voiceName}" select ho gayi.`);
              }}
              language={profile.language}
              pitch={profile.voicePitch ?? 1.02}
              onPitchChange={(nextPitch) => {
                ttsEngine.setVoicePitch(nextPitch);
                patchProfile({ voicePitch: nextPitch });
              }}
            />
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. AI PERSONALITY & CUSTOM INSTRUCTIONS                           */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--urfi-accent)]" />
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">AI Personality &amp; Instructions</h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-[11px] font-medium text-[var(--urfi-accent)]">
              Female Identity: Permanent
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1.5">
              Assistant Personality Profile
            </label>
            <input
              type="text"
              value={profile.personality || ''}
              onChange={(e) => patchProfile({ personality: e.target.value })}
              placeholder="Caring, respectful Pakistani female companion and friend"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-medium text-[var(--urfi-text-muted)]">
                Custom Instructions (URFI hamesha in rules par amal karegi)
              </label>
              <button
                type="button"
                onClick={() =>
                  patchProfile(
                    { customInstructions: customInstructionsDraft.trim() },
                    'Custom instructions mehfooz ho gayi hain.'
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-[11px] font-semibold cursor-pointer"
              >
                Save Instructions
              </button>
            </div>
            <textarea
              rows={3}
              value={customInstructionsDraft}
              onChange={(e) => setCustomInstructionsDraft(e.target.value)}
              placeholder="Maslan: Mujhe har baat short points mein samjhaya karo, aur YouTube titles mein emojis mat lagaya karo..."
              className="w-full p-3 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)] resize-y leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
                Response Length
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['short', 'balanced', 'detailed'] as ResponseLength[]).map((len) => (
                  <button
                    key={len}
                    type="button"
                    onClick={() =>
                      patchProfile({
                        responseLength: len,
                        promptRefinerMode: len === 'detailed' ? 'detailed' : 'concise',
                      })
                    }
                    className={`min-h-[40px] rounded-xl border text-xs font-medium capitalize cursor-pointer ${
                      (profile.responseLength || 'balanced') === len
                        ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {len}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
                Conversation Style
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'warm', label: 'Caring' },
                    { id: 'casual', label: 'Friendly' },
                    { id: 'professional', label: 'Professional' },
                    { id: 'formal', label: 'Formal' },
                  ] as Array<{ id: ConversationStyle; label: string }>
                ).map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    data-testid={`settings-personality-${style.id}`}
                    onClick={() =>
                      patchProfile(
                        { conversationStyle: style.id },
                        `AI Personality "${style.label}" set ho gayi.`
                      )
                    }
                    className={`min-h-[44px] px-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      (profile.conversationStyle || 'warm') === style.id
                        ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
            <div>
              <p className="text-sm font-medium text-[var(--urfi-text)]">Smart Response Formatting</p>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                Structured headings, lists aur clean code blocks automatically use karein
              </p>
            </div>
            <button
              type="button"
              onClick={() => patchProfile({ smartResponse: !(profile.smartResponse ?? true) })}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                profile.smartResponse ?? true ? 'bg-[var(--urfi-accent)]' : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
              }`}
              aria-label="Toggle Smart Response"
            >
              <span
                className={`w-5 h-5 rounded-full bg-white absolute top-1 transition-transform ${
                  profile.smartResponse ?? true ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. MEMORY                                                         */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Brain className="w-4 h-4 text-[var(--urfi-accent)]" />
              <div>
                <h2 className="text-base font-semibold text-[var(--urfi-text)]">
                  Memory &amp; Saved Preferences
                </h2>
                <p className="text-xs text-[var(--urfi-text-muted)]">
                  Aapki preferences aur saved instructions jo URFI guftagu mein yaad rakhti hai
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMemory}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                memoryOn ? 'bg-[var(--urfi-accent)]' : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
              }`}
              aria-label="Toggle Memory"
            >
              <span
                className={`w-5 h-5 rounded-full bg-white absolute top-1 transition-transform ${
                  memoryOn ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <form onSubmit={handleAddMemory} className="flex gap-2">
            <input
              type="text"
              value={newMemoryText}
              onChange={(e) => setNewMemoryText(e.target.value)}
              placeholder="Nayi preference ya info add karein (e.g. Mujhe Urdu short answers pasand hain)..."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
            />
            <button
              type="submit"
              disabled={!newMemoryText.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {memories.length === 0 ? (
              <p className="text-xs text-[var(--urfi-text-muted)] py-4 text-center">
                Abhi koi saved memory item nahi hai.
              </p>
            ) : (
              memories.map((item) => {
                const isEditing = editingMemoryId === item.id;
                const isSelected = selectedMemoryIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-2">
                        <input
                          type="text"
                          value={editingMemoryDraft}
                          onChange={(e) => setEditingMemoryDraft(e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--urfi-input)] border border-[var(--urfi-accent)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleSaveMemoryEdit}
                          className="p-1.5 rounded-lg bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMemoryId(null)}
                          className="p-1.5 rounded-lg bg-[var(--urfi-card)] text-[var(--urfi-text)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleMemorySelect(item.id)}
                            className="w-4 h-4 accent-[var(--urfi-accent)] shrink-0"
                          />
                          <span className="text-xs sm:text-sm text-[var(--urfi-text)] truncate">
                            {item.text}
                          </span>
                        </label>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemoryId(item.id);
                              setEditingMemoryDraft(item.text);
                            }}
                            className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-accent)] cursor-pointer"
                            aria-label="Edit memory"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMemory(item.id)}
                            className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-rose-400 cursor-pointer"
                            aria-label="Delete memory"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
            {selectedMemoryIds.length > 0 ? (
              <button
                type="button"
                onClick={handleDeleteSelectedMemories}
                className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-medium text-rose-400 cursor-pointer"
              >
                Delete Selected ({selectedMemoryIds.length})
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => setConfirmClearMemory(true)}
              className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-medium text-rose-400 cursor-pointer"
            >
              Clear All Memory
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. NOTIFICATIONS                                                  */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[var(--urfi-accent)]" />
              <div>
                <h2 className="text-base font-semibold text-[var(--urfi-text)]">Notifications</h2>
                <p className="text-xs text-[var(--urfi-text-muted)]">
                  Browser Status: {notificationPermission}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleNotifications}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                profile.notificationsEnabled ?? true
                  ? 'bg-[var(--urfi-accent)]'
                  : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
              }`}
              aria-label="Toggle Notifications"
            >
              <span
                className={`w-5 h-5 rounded-full bg-white absolute top-1 transition-transform ${
                  profile.notificationsEnabled ?? true ? 'left-6' : 'left-1'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { key: 'alarms', label: 'Alarm Alerts' },
                { key: 'reminders', label: 'Task Reminders' },
                { key: 'assistant', label: 'Assistant Updates' },
              ] as const
            ).map((pref) => {
              const checked = profile.notificationPrefs?.[pref.key] ?? true;
              return (
                <button
                  key={pref.key}
                  type="button"
                  onClick={() =>
                    patchProfile({
                      notificationPrefs: {
                        alarms: profile.notificationPrefs?.alarms ?? true,
                        reminders: profile.notificationPrefs?.reminders ?? true,
                        assistant: profile.notificationPrefs?.assistant ?? true,
                        [pref.key]: !checked,
                      },
                    })
                  }
                  className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between cursor-pointer ${
                    checked
                      ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                  }`}
                >
                  <span>{pref.label}</span>
                  <Check className={`w-3.5 h-3.5 text-[var(--urfi-accent)] ${checked ? 'opacity-100' : 'opacity-20'}`} />
                </button>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* 7. PERMISSIONS, WAKE-WORD & CONNECTED SERVICES                    */}
        {/* ================================================================= */}
        <section ref={permissionsSectionRef}>
          <PermissionsSettingsSection
            permissionConsents={permissionConsents}
            onUpdatePermissionConsent={onUpdatePermissionConsent}
            quickContacts={quickContacts}
            onSaveQuickContact={onSaveQuickContact}
            onDeleteQuickContact={onDeleteQuickContact}
            actionLogs={actionLogs}
            onUpdateActionLog={onUpdateActionLog}
            wakeWordConfig={
              profile.wakeWordConfig || {
                enabled: false,
                phrase: 'Hey Urfi',
                autoConnectLive: true,
                playChime: true,
                sensitivity: 'standard',
              }
            }
            wakeWordStatus={wakeWordStatus}
            onChangeWakeWordConfig={onChangeWakeWordConfig}
            language={profile.language}
            onOpenDriveModal={onOpenDriveModal}
          />
        </section>

        {/* ================================================================= */}
        {/* 8. PRIVACY & SECURITY                                             */}
        {/* ================================================================= */}
        <section
          ref={privacySectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--urfi-accent)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">
              Privacy &amp; Security
            </h2>
          </div>

          {/* Microphone Indicator, Listening Control & Data Protection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--urfi-text)] flex items-center gap-1.5">
                  {permissionConsents.microphone ? (
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>Mic Indicator</span>
                </p>
                <span
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${
                    permissionConsents.microphone
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  }`}
                >
                  {permissionConsents.microphone ? 'Allowed' : 'Permission Off'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                {profile.wakeWordConfig?.enabled
                  ? `Wake word "${profile.wakeWordConfig.phrase || 'Hey Urfi'}" active hai.`
                  : 'Sirf jab aap orb ya mic button tap karein tab suna jata hai.'}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
              <div>
                <p className="text-xs font-semibold text-[var(--urfi-text)]">
                  Listening Control
                </p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">
                  Continuous voice reply loop
                </p>
              </div>
              <button
                type="button"
                data-testid="settings-listening-control-toggle"
                aria-pressed={profile.handsFreeContinuous ?? true}
                onClick={() =>
                  patchProfile(
                    { handsFreeContinuous: !(profile.handsFreeContinuous ?? true) },
                    !(profile.handsFreeContinuous ?? true)
                      ? 'Continuous listening ON ho gayi.'
                      : 'Continuous listening OFF ho gayi.'
                  )
                }
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.handsFreeContinuous ?? true
                    ? 'bg-[var(--urfi-accent)]'
                    : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Continuous Listening"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.handsFreeContinuous ?? true ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1.5">
              <p className="text-xs font-semibold text-[var(--urfi-text)] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>Data Protection</span>
              </p>
              <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                Passcode SHA-256 hash mein mehfooz hai, aur sensitive actions se pehle ijazat li jati hai.
              </p>
            </div>
          </div>

          {/* App Lock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
            <div>
              <p className="text-sm font-medium text-[var(--urfi-text)] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--urfi-accent)]" />
                <span>App Lock</span>
              </p>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                {passcodeConfigured
                  ? 'SHA-256 hashed password protected'
                  : 'Protect URFI with a personal passcode'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>{passcodeConfigured ? 'Change Password' : 'Set Password'}</span>
              </button>
              {appLockOn && (
                <button
                  type="button"
                  onClick={onLockAppNow}
                  className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent)] text-xs font-semibold text-[var(--urfi-accent-contrast)] cursor-pointer"
                >
                  Lock Now
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleAppLock}
                className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  appLockOn ? 'bg-[var(--urfi-accent)]' : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle App Lock"
              >
                <span
                  className={`w-5 h-5 rounded-full bg-white absolute top-1 transition-transform ${
                    appLockOn ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Temporary Chat, Permission Check & Session Management */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
              <div>
                <p className="text-xs sm:text-sm font-medium text-[var(--urfi-text)]">
                  Temporary Private Chat
                </p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">
                  Nayi guftagu history mein save na karein
                </p>
              </div>
              <button
                type="button"
                onClick={() => patchProfile({ temporaryChat: !profile.temporaryChat })}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.temporaryChat ? 'bg-[var(--urfi-accent)]' : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Temporary Chat"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.temporaryChat ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
              <div>
                <p className="text-xs sm:text-sm font-medium text-[var(--urfi-text)]">
                  Permission Before Actions
                </p>
                <p className="text-[11px] text-[var(--urfi-text-muted)]">
                  Sensitive actions se pehle ijazat lein
                </p>
              </div>
              <button
                type="button"
                onClick={() => patchProfile({ requireApproval: !(profile.requireApproval ?? true) })}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  profile.requireApproval ?? true
                    ? 'bg-[var(--urfi-accent)]'
                    : 'bg-[var(--urfi-card-hover)] border border-[var(--urfi-border)]'
                }`}
                aria-label="Toggle Permission Check"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    profile.requireApproval ?? true ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Session Management */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
            <div>
              <p className="text-sm font-medium text-[var(--urfi-text)]">
                Session Management ({conversationsCount} Active Sessions)
              </p>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                Tamam saved chat sessions close aur clear karein (memories mehfooz rahengi)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClearSessions(true)}
              disabled={conversationsCount === 0}
              className="px-3.5 py-2 rounded-xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] hover:border-rose-400 disabled:opacity-40 cursor-pointer shrink-0"
            >
              Clear Active Sessions
            </button>
          </div>

          <BackupRestoreSection
            notes={notes}
            tasks={tasks}
            onRestoreData={onRestoreData}
            language={profile.language === 'ur' ? 'ur' : profile.language === 'roman-ur' ? 'roman-ur' : 'en'}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
            <div>
              <p className="text-sm font-semibold text-rose-400">
                Delete Account &amp; Reset All Data
              </p>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                Tamam conversations, favorites, memories, profile settings, tasks aur alarms erase karein
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Delete Account
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 8. GENERAL: HELP & SUPPORT, FEEDBACK, ABOUT URFI & APP VERSION    */}
        {/* ================================================================= */}
        <section
          ref={helpSectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5"
        >
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-4 h-4 text-[var(--urfi-accent)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">Help &amp; Support</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1">
              <p className="font-semibold text-[var(--urfi-text)]">Chat &amp; Attachments</p>
              <p className="text-[var(--urfi-text-muted)] leading-relaxed">
                New Chat mein images, documents (.txt, .pdf, .md), voice typing, copy/edit/regenerate aur PDF export use karein.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1">
              <p className="font-semibold text-[var(--urfi-text)]">Voice Call &amp; Lip-Sync</p>
              <p className="text-[var(--urfi-text-muted)] leading-relaxed">
                Live Listen khol kar Start Voice Call tap karein — mic mute/unmute, speaker mute, continuous call aur live transcript controls ke saath.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1">
              <p className="font-semibold text-[var(--urfi-text)]">Privacy &amp; Memory</p>
              <p className="text-[var(--urfi-text-muted)] leading-relaxed">
                Aap Memory ko upar se on/off, edit ya clear kar sakte hain, aur App Lock se personal data mehfooz rakh sakte hain.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-1">
              <p className="font-semibold text-[var(--urfi-text)]">Pakistani Urdu &amp; Respectful Tone</p>
              <p className="text-[var(--urfi-text-muted)] leading-relaxed">
                URFI Urdu, Roman Urdu, English, Hindi, Sindhi aur Pashto samajhti hain aur hamesha caring female companion ke taur par jawab deti hain.
              </p>
            </div>
          </div>

          {/* Feedback Form */}
          <form
            onSubmit={handleSendFeedback}
            className="p-4 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquareHeart className="w-4 h-4 text-[var(--urfi-accent)]" />
                <span className="text-xs font-semibold text-[var(--urfi-text)]">
                  Send Feedback
                </span>
              </div>
              {feedbackList.length > 0 && (
                <span className="text-[11px] font-mono text-[var(--urfi-text-muted)]">
                  {feedbackList.length} saved
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'helpful', label: 'Helpful' },
                  { id: 'suggestion', label: 'Suggestion' },
                  { id: 'issue', label: 'Report Issue' },
                ] as Array<{ id: FeedbackEntry['rating']; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFeedbackType(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                    feedbackType === opt.id
                      ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)] font-semibold'
                      : 'bg-[var(--urfi-card)] text-[var(--urfi-text-muted)] border-[var(--urfi-border)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Apna feedback ya suggestion yahan likhein..."
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
              />
              <button
                type="submit"
                disabled={!feedbackText.trim()}
                className="min-h-[40px] px-4 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit</span>
              </button>
            </div>
          </form>
        </section>

        {/* About URFI & App Version */}
        <section
          ref={aboutSectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[var(--urfi-accent)]" />
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">About URFI</h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-[11px] font-mono text-[var(--urfi-text-muted)]">
              Version v4.0.0
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)] leading-relaxed">
            URFI AI aapki intelligent Pakistani female personal companion hai jo Ilyas ke liye Pure Deep Black &amp; Emerald glassmorphic interface ke saath tayyar ki gayi hai — natural Urdu female voice calls, opt-in "Hey Urfi" wake-word, WhatsApp/Call/App confirmation gates, Capacitor Android APK bridge, smart memory controls, aur mazboot privacy ke saath.
          </p>
        </section>
      </div>

      {/* Password Setup Modal */}
      {passwordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePasscode}
            className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[var(--urfi-text)]">
                {passcodeConfigured ? 'Change App Lock Password' : 'Set App Lock Password'}
              </h3>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="p-1 text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="New password (min 4 characters)"
                autoFocus
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none"
              />
              <input
                type="password"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value)}
                placeholder="Confirm password"
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none"
              />
              {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold cursor-pointer"
              >
                Save Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clear Memory Confirmation */}
      {confirmClearMemory && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              Clear All Saved Memory?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Is se aap ki tamam saved personal memories remove ho jayengi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearMemory(false)}
                className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearMemoryConfirmed}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Sessions Confirmation */}
      {confirmClearSessions && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              Clear All Chat Sessions?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Is se aap ke tamam saved chat threads clear ho jayenge.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearSessions(false)}
                className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearAllConversations();
                  setConfirmClearSessions(false);
                  notifySaved('Tamam chat sessions clear kar diye gaye.');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white cursor-pointer"
              >
                Clear Sessions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Account / Erase All Data Confirmation */}
      {confirmDeleteAccount && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-rose-500/40 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-rose-400">
              Delete Account &amp; All Data?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Confirm karne ke liye neeche <strong className="text-[var(--urfi-text)]">DELETE</strong> likhein. Is ke baad tamam data reset ho jayega.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-rose-500/35 text-sm text-[var(--urfi-text)] outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAccount(false);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2 rounded-xl bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                onClick={() => {
                  onDeleteAllUserData();
                  setConfirmDeleteAccount(false);
                  setDeleteConfirmText('');
                  setMemories([]);
                  setSelectedMemoryIds([]);
                  setAppLockOn(false);
                  setPasscodeConfigured(false);
                  notifySaved('Tamam account aur local data reset ho gaya.');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
              >
                Erase Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
