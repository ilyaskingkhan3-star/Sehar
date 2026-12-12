import React, { useState, useRef } from 'react';
import {
  Bell,
  Brain,
  Camera,
  Check,
  Edit3,
  Globe,
  KeyRound,
  Lock,
  Palette,
  Plus,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppearanceMode,
  ChatBackgroundStyle,
  ChatFontSize,
  ChatScriptMode,
  ConversationStyle,
  Note,
  ResponseLength,
  Task,
  UserLanguage,
  UserProfile,
} from '../types';
import { PORTRAIT_THEME_PHOTOS } from '../services/theme';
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
import { GoogleDriveSettingsSection } from './GoogleDriveSettingsSection';
import { ttsEngine } from '../services/ttsEngine';

interface SettingsPageProps {
  profile: UserProfile;
  portraitSelection: string;
  onPortraitSelectionChange: (id: string) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onClearAllConversations: () => void;
  onDeleteAllUserData: () => void;
  onLockAppNow: () => void;
  notes: Note[];
  tasks: Task[];
  onRestoreData: (notes: Note[], tasks: Task[], mode: 'merge' | 'replace') => void;
  onOpenDriveModal: () => void;
}

const ACCENT_SWATCHES = [
  { label: 'Champagne Gold', hex: '#D6B779' },
  { label: 'Sage Olive', hex: '#8EB08E' },
  { label: 'Warm Amber', hex: '#E6A954' },
  { label: 'Rose Champagne', hex: '#DDA7A5' },
  { label: 'Sky Slate', hex: '#7DB7DC' },
];

const CHAT_BACKGROUNDS: Array<{ id: ChatBackgroundStyle; label: string; preview: string }> = [
  { id: 'obsidian', label: 'Obsidian Black', preview: '#111114' },
  { id: 'gold-glow', label: 'Champagne Glow', preview: 'radial-gradient(circle at top, #2B2418, #111114)' },
  { id: 'olive-mist', label: 'Olive Mist', preview: 'radial-gradient(circle at top, #263326, #111114)' },
  { id: 'slate-minimal', label: 'Charcoal Slate', preview: '#18181D' },
  { id: 'portrait-tint', label: 'Warm Velvet', preview: 'linear-gradient(180deg, #241F17, #111114)' },
];

const LANGUAGE_OPTIONS: Array<{ id: UserLanguage; label: string; native: string }> = [
  { id: 'ur', label: 'Urdu', native: 'اردو' },
  { id: 'roman-ur', label: 'Roman Urdu', native: 'Asaan Urdu' },
  { id: 'en', label: 'English', native: 'English' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { id: 'sd', label: 'Sindhi', native: 'سنڌي' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  portraitSelection,
  onPortraitSelectionChange,
  onUpdateProfile,
  onClearAllConversations,
  onDeleteAllUserData,
  onLockAppNow,
  notes,
  tasks,
  onRestoreData,
  onOpenDriveModal,
}) => {
  const [memories, setMemories] = useState<MemoryItem[]>(() => getMemories());
  const [memoryOn, setMemoryOn] = useState<boolean>(() => profile.memoryEnabled ?? isMemoryEnabled());
  const [newMemoryText, setNewMemoryText] = useState('');
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryDraft, setEditingMemoryDraft] = useState('');

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name || 'Ilyas');
  const [nicknameDraft, setNicknameDraft] = useState(profile.nickname || 'Khan');
  const [topicsDraft, setTopicsDraft] = useState((profile.favoriteTopics || []).join(', '));

  const [appLockOn, setAppLockOn] = useState<boolean>(() => isAppLockEnabled());
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean>(() => hasPasscodeConfigured());
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [confirmClearMemory, setConfirmClearMemory] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [notificationPermission, setNotificationPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const avatarFileRef = useRef<HTMLInputElement>(null);
  const privacySectionRef = useRef<HTMLElement>(null);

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
  };

  const handleClearMemoryConfirmed = () => {
    clearMemories();
    setMemories([]);
    onClearAllConversations();
    setConfirmClearMemory(false);
    notifySaved('Conversation aur saved memory clear kar di gayi.');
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

  const activeAvatar = profile.avatarUrl || PORTRAIT_THEME_PHOTOS[0].url;

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-4xl mx-auto space-y-6 pb-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1
              className="text-2xl sm:text-3xl font-semibold text-[var(--urfi-text)]"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Settings &amp; Profile
            </h1>
            <p className="text-xs sm:text-sm text-[var(--urfi-text-muted)]">
              Appearance, language, AI preferences, memory, privacy aur notifications control karein.
            </p>
          </div>
          {statusBanner && (
            <div className="px-3 py-1.5 rounded-xl bg-[var(--urfi-olive)] border border-[var(--urfi-gold)]/40 text-xs font-medium text-[#F5F0E8]">
              {statusBanner}
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 1. PROFILE SECTION                                                */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={activeAvatar}
                  alt={profile.name}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-[50%_15%] border-2 border-[var(--urfi-gold)]"
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[var(--urfi-gold)] text-[#111114] flex items-center justify-center shadow cursor-pointer"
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
                  <span className="px-2 py-0.5 rounded-md bg-[var(--urfi-olive)] text-[#F5F0E8] text-[11px] font-medium">
                    {profile.nickname || 'Khan'}
                  </span>
                </div>
                <p className="text-xs text-[var(--urfi-text-muted)]">
                  Primary Owner · Female AI Assistant (URFI)
                </p>
                <p className="text-[11px] text-[var(--urfi-gold)]">
                  Interests: {(profile.favoriteTopics || []).join(', ') || 'General'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingProfile((v) => !v)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--urfi-gold)]" />
                <span>{editingProfile ? 'Close Editor' : 'Edit Profile'}</span>
              </button>
              <button
                type="button"
                onClick={() => privacySectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="min-h-[40px] px-3.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[var(--urfi-gold)]" />
                <span>Privacy Settings</span>
              </button>
            </div>
          </div>

          {/* Quick Portrait Preset Picker */}
          <div className="space-y-2 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <p className="text-xs font-medium text-[var(--urfi-text-muted)]">
              Profile &amp; URFI Portrait Selection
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
                        ? 'border-[var(--urfi-gold)] bg-[var(--urfi-olive)] text-[#F5F0E8]'
                        : 'border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)] text-[var(--urfi-text)]'
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={photo.label}
                      className="w-7 h-7 rounded-lg object-cover object-top"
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
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-gold)]"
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
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-gold)]"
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
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-gold)]"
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
                  className="px-5 py-2 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold cursor-pointer"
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
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex items-center gap-2.5">
            <Palette className="w-4 h-4 text-[var(--urfi-gold)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">Appearance</h2>
          </div>

          {/* Theme Mode: Dark / Light / Custom */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Theme Mode
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'dark', label: 'Dark Theme' },
                  { id: 'light', label: 'Light Theme' },
                  { id: 'custom', label: 'Custom Theme' },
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
                        ? 'bg-[var(--urfi-olive)] border-[var(--urfi-gold)] text-[#F5F0E8]'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = (profile.accentColor || '#D6B779').toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() =>
                      patchProfile(
                        { accentColor: swatch.hex, appearanceMode: profile.appearanceMode === 'light' ? 'light' : 'custom' },
                        `Accent color ${swatch.label} set ho gaya.`
                      )
                    }
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                      active
                        ? 'border-[var(--urfi-gold)] bg-[var(--urfi-surface)] text-[var(--urfi-text)] font-semibold'
                        : 'border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)] text-[var(--urfi-text-muted)]'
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
              <label className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)] text-xs text-[var(--urfi-text)] cursor-pointer">
                <input
                  type="color"
                  value={profile.accentColor || '#D6B779'}
                  onChange={(e) =>
                    patchProfile({
                      accentColor: e.target.value,
                      appearanceMode: profile.appearanceMode === 'light' ? 'light' : 'custom',
                    })
                  }
                  className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                />
                <span>Custom</span>
              </label>
            </div>
          </div>

          {/* Chat Background */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--urfi-text-muted)] block">
              Chat Background
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CHAT_BACKGROUNDS.map((bg) => {
                const active = (profile.chatBackground || 'obsidian') === bg.id;
                return (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => patchProfile({ chatBackground: bg.id }, `Chat background "${bg.label}" set ho gaya.`)}
                    className={`p-2.5 rounded-xl border text-left space-y-2 cursor-pointer ${
                      active
                        ? 'border-[var(--urfi-gold)] bg-[var(--urfi-olive)] text-[#F5F0E8]'
                        : 'border-[var(--urfi-border-subtle)] bg-[var(--urfi-surface)] text-[var(--urfi-text)]'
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

          {/* Font Size & Chat Script */}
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
                        ? 'bg-[var(--urfi-gold)] text-[#111114] border-[var(--urfi-gold)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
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
                        ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border-[var(--urfi-gold)]'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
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
        {/* 3. LANGUAGE & VOICE                                               */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-[var(--urfi-gold)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">Language &amp; Voice</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {LANGUAGE_OPTIONS.map((lang) => {
              const active = profile.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => patchProfile({ language: lang.id }, `Language ${lang.label} select ho gayi.`)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--urfi-olive)] border-[var(--urfi-gold)] text-[#F5F0E8]'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
                  }`}
                >
                  <p className="text-xs font-semibold">{lang.label}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">{lang.native}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--urfi-border-subtle)]">
            <div>
              <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1.5">
                Female Voice Profile
              </label>
              <select
                value={profile.voice || 'Kore'}
                onChange={(e) => {
                  ttsEngine.setVoice(e.target.value);
                  patchProfile({ voice: e.target.value });
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none"
              >
                <option value="Kore">Kore — Clear Pakistani Urdu &amp; English (Female)</option>
                <option value="Aoede">Aoede — Soft &amp; Warm (Female)</option>
                <option value="Leda">Leda — Gentle &amp; Natural (Female)</option>
                <option value="Zephyr">Zephyr — Bright &amp; Crisp (Female)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1.5">
                Speech Speed: {(profile.speechRate || 1.0).toFixed(1)}x
              </label>
              <div className="flex items-center gap-3 pt-1">
                <Volume2 className="w-4 h-4 text-[var(--urfi-gold)] shrink-0" />
                <input
                  type="range"
                  min="0.7"
                  max="1.4"
                  step="0.1"
                  value={profile.speechRate || 1.0}
                  onChange={(e) => {
                    const rate = parseFloat(e.target.value);
                    ttsEngine.setSpeechRate(rate);
                    patchProfile({ speechRate: rate });
                  }}
                  className="flex-1 accent-[#D6B779]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 4. AI PREFERENCES                                                 */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--urfi-gold)]" />
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">AI Preferences</h2>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[var(--urfi-olive)] border border-[var(--urfi-gold)]/35 text-[11px] font-medium text-[#F5F0E8]">
              Female Identity: Permanent
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--urfi-text-muted)] mb-1.5">
              Assistant Personality
            </label>
            <input
              type="text"
              value={profile.personality || ''}
              onChange={(e) => patchProfile({ personality: e.target.value })}
              placeholder="Intelligent, caring, respectful female assistant"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-gold)]"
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
                        ? 'bg-[var(--urfi-gold)] text-[#111114] border-[var(--urfi-gold)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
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
              <div className="grid grid-cols-2 gap-2">
                {(['warm', 'professional', 'concise', 'creative'] as ConversationStyle[]).map(
                  (style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => patchProfile({ conversationStyle: style })}
                      className={`min-h-[38px] rounded-xl border text-xs font-medium capitalize cursor-pointer ${
                        (profile.conversationStyle || 'warm') === style
                          ? 'bg-[var(--urfi-olive)] text-[#F5F0E8] border-[var(--urfi-gold)]'
                          : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text)]'
                      }`}
                    >
                      {style}
                    </button>
                  )
                )}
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
                profile.smartResponse ?? true ? 'bg-[var(--urfi-gold)]' : 'bg-black/35 border border-white/15'
              }`}
              aria-label="Toggle Smart Response"
            >
              <span
                className={`w-5 h-5 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                  profile.smartResponse ?? true ? 'left-6' : 'left-1 bg-white/80'
                }`}
              />
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 5. MEMORY SETTINGS                                                */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Brain className="w-4 h-4 text-[var(--urfi-gold)]" />
              <div>
                <h2 className="text-base font-semibold text-[var(--urfi-text)]">Memory Settings</h2>
                <p className="text-xs text-[var(--urfi-text-muted)]">
                  Saved personal facts jo URFI aapki madad ke liye yaad rakhti hain
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMemory}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                memoryOn ? 'bg-[var(--urfi-gold)]' : 'bg-black/35 border border-white/15'
              }`}
              aria-label="Toggle Memory"
            >
              <span
                className={`w-5 h-5 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                  memoryOn ? 'left-6' : 'left-1 bg-white/80'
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
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-gold)]"
            />
            <button
              type="submit"
              disabled={!newMemoryText.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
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
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/25 border border-[var(--urfi-gold)] text-xs sm:text-sm text-[var(--urfi-text)] outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleSaveMemoryEdit}
                          className="p-1.5 rounded-lg bg-[var(--urfi-gold)] text-[#111114] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMemoryId(null)}
                          className="p-1.5 rounded-lg bg-white/10 text-[var(--urfi-text)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs sm:text-sm text-[var(--urfi-text)] flex-1">
                          {item.text}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMemoryId(item.id);
                              setEditingMemoryDraft(item.text);
                            }}
                            className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-gold)] cursor-pointer"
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

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setConfirmClearMemory(true)}
              className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-medium text-rose-300 cursor-pointer"
            >
              Clear Conversation Memory
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* 6. NOTIFICATIONS                                                  */}
        {/* ================================================================= */}
        <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-[var(--urfi-gold)]" />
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
                  ? 'bg-[var(--urfi-gold)]'
                  : 'bg-black/35 border border-white/15'
              }`}
              aria-label="Toggle Notifications"
            >
              <span
                className={`w-5 h-5 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                  profile.notificationsEnabled ?? true ? 'left-6' : 'left-1 bg-white/80'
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
                      ? 'bg-[var(--urfi-olive)] border-[var(--urfi-gold)] text-[#F5F0E8]'
                      : 'bg-[var(--urfi-surface)] border-[var(--urfi-border-subtle)] text-[var(--urfi-text-muted)]'
                  }`}
                >
                  <span>{pref.label}</span>
                  <Check className={`w-3.5 h-3.5 ${checked ? 'opacity-100' : 'opacity-20'}`} />
                </button>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* 7. PRIVACY & SECURITY                                             */}
        {/* ================================================================= */}
        <section
          ref={privacySectionRef}
          className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--urfi-gold)]" />
            <h2 className="text-base font-semibold text-[var(--urfi-text)]">
              Privacy &amp; Security
            </h2>
          </div>

          {/* App Lock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)]">
            <div>
              <p className="text-sm font-medium text-[var(--urfi-text)] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[var(--urfi-gold)]" />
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
                <KeyRound className="w-3.5 h-3.5 text-[var(--urfi-gold)]" />
                <span>{passcodeConfigured ? 'Change Password' : 'Set Password'}</span>
              </button>
              {appLockOn && (
                <button
                  type="button"
                  onClick={onLockAppNow}
                  className="px-3 py-1.5 rounded-xl bg-[var(--urfi-olive)] text-xs font-medium text-[#F5F0E8] cursor-pointer"
                >
                  Lock Now
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleAppLock}
                className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                  appLockOn ? 'bg-[var(--urfi-gold)]' : 'bg-black/35 border border-white/15'
                }`}
                aria-label="Toggle App Lock"
              >
                <span
                  className={`w-5 h-5 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                    appLockOn ? 'left-6' : 'left-1 bg-white/80'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Temporary Chat & Strict Permission */}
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
                  profile.temporaryChat ? 'bg-[var(--urfi-gold)]' : 'bg-black/35 border border-white/15'
                }`}
                aria-label="Toggle Temporary Chat"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                    profile.temporaryChat ? 'left-6' : 'left-1 bg-white/80'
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
                    ? 'bg-[var(--urfi-gold)]'
                    : 'bg-black/35 border border-white/15'
                }`}
                aria-label="Toggle Permission Check"
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#111114] absolute top-1 transition-transform ${
                    profile.requireApproval ?? true ? 'left-6' : 'left-1 bg-white/80'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Cloud Drive & Data Backup */}
          <GoogleDriveSettingsSection
            onOpenDriveModal={onOpenDriveModal}
            currentTheme={profile.theme}
          />

          <BackupRestoreSection
            notes={notes}
            tasks={tasks}
            onRestoreData={onRestoreData}
            language={profile.language === 'ur' ? 'ur' : profile.language === 'roman-ur' ? 'roman-ur' : 'en'}
          />

          {/* Delete Account / Erase All Local Data */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
            <div>
              <p className="text-sm font-semibold text-rose-300">
                Delete Account &amp; Reset All Data
              </p>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                Tamam conversations, memories, profile settings, tasks aur alarms erase karein
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Delete Data
            </button>
          </div>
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
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none"
              />
              <input
                type="password"
                value={pinConfirm}
                onChange={(e) => setPinConfirm(e.target.value)}
                placeholder="Confirm password"
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none"
              />
              {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs text-[var(--urfi-text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[var(--urfi-gold)] text-[#111114] text-xs font-semibold cursor-pointer"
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
              Clear Conversation Memory?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Is se aap ki saved personal memories aur chat history remove ho jayegi.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearMemory(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs text-[var(--urfi-text)] cursor-pointer"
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

      {/* Delete Account / Erase All Data Confirmation */}
      {confirmDeleteAccount && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[var(--urfi-card)] border border-rose-500/40 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-semibold text-rose-300">
              Delete All Local Data?
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed">
              Confirm karne ke liye neeche <strong className="text-[var(--urfi-text)]">DELETE</strong> likhein. Is ke baad tamam data reset ho jayega.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-surface)] border border-rose-500/35 text-sm text-[var(--urfi-text)] outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteAccount(false);
                  setDeleteConfirmText('');
                }}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs text-[var(--urfi-text)] cursor-pointer"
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
                  setAppLockOn(false);
                  setPasscodeConfigured(false);
                  notifySaved('Tamam local data reset ho gaya.');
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
