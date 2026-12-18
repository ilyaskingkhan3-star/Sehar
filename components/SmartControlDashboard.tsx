import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  AlarmClock,
  AlertTriangle,
  AppWindow,
  BatteryCharging,
  BellRing,
  Bluetooth,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Contact,
  Eye,
  EyeOff,
  Flashlight,
  HardDrive,
  Info,
  MapPin,
  MessageCircle,
  Mic,
  Minus,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Settings2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import {
  Alarm,
  InstalledMobileApp,
  MobileActionLog,
  PendingMobileAction,
  PermissionConsentMap,
  PermissionKey,
  QuickContact,
  Reminder,
} from '../types';
import {
  KNOWN_MOBILE_APPS,
  NativeNotificationItem,
  executeOpenDeviceSetting,
  fetchInstalledAndroidApps,
  fetchNativeNotifications,
  getDeviceVolumeStatus,
  getFlashlightHardwareStatus,
  getNotificationAccessStatusNative,
  getWhatsAppCloudStatus,
  isNativeAndroidApk,
  isWebContactPickerSupported,
  launchAppByQuery,
  openGoogleMapsNavigation,
  pickContactFromDeviceBrowser,
  pickNativeAndroidContact,
  redactSensitiveNotificationText,
  scheduleNativeAndroidAlarm,
  setDeviceFlashlight,
  setDeviceVolume,
} from '../services/androidBridgeService';
import {
  createAlarmFromDate,
  formatAlarmDateLabel,
  formatAlarmTime12h,
  parseAlarmCommand,
  parseReminderCommand,
} from '../services/alarmService';
import { requestPermissionByKey } from '../services/permissionService';
import { lookupContactsWithAndroidFallback } from '../services/mobileAssistantService';

interface SmartControlDashboardProps {
  contacts: QuickContact[];
  alarms: Alarm[];
  reminders: Reminder[];
  permissionConsents: PermissionConsentMap;
  actionLogs: MobileActionLog[];
  onUpdatePermissionConsent: (key: PermissionKey, granted: boolean) => void;
  onSaveQuickContact: (contact: QuickContact) => void;
  onDeleteQuickContact?: (id: string) => void;
  onLogAction: (log: MobileActionLog) => void;
  onRequestActionModal: (action: PendingMobileAction) => void;
  onScheduleAlarm: (alarm: Alarm) => void;
  onScheduleReminder: (title: string, date: string, time: string) => void;
  onAlarmsChange?: (alarms: Alarm[]) => void;
  onRemindersChange?: (reminders: Reminder[]) => void;
  onOpenTasksModal: (tab: 'tasks' | 'alarms' | 'reminders') => void;
  onSummarizeNotifications: (prompt: string) => void;
}

type AudioStreamKey = 'media' | 'ring' | 'alarm';

const STREAM_META: Array<{ id: AudioStreamKey; label: string }> = [
  { id: 'media', label: 'Media' },
  { id: 'ring', label: 'Ring' },
  { id: 'alarm', label: 'Alarm' },
];

const SETTINGS_SHORTCUTS: Array<{
  key: NonNullable<PendingMobileAction['settingKey']>;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'wifi', label: 'Wi-Fi', desc: 'Networks', icon: Wifi },
  { key: 'bluetooth', label: 'Bluetooth', desc: 'Paired devices', icon: Bluetooth },
  { key: 'display', label: 'Display', desc: 'Brightness', icon: Sun },
  { key: 'sound', label: 'Sound', desc: 'Volume & DND', icon: Volume2 },
  { key: 'location', label: 'Location', desc: 'GPS & privacy', icon: MapPin },
  { key: 'battery', label: 'Battery', desc: 'Optimization', icon: BatteryCharging },
  { key: 'storage', label: 'Storage', desc: 'Space & files', icon: HardDrive },
  { key: 'apps', label: 'Apps', desc: 'Permissions', icon: AppWindow },
];

const CARD_CLASS =
  'rounded-3xl bg-[#070B14]/90 border border-white/[0.08] hover:border-sky-400/20 backdrop-blur-xl p-4 sm:p-5 space-y-4 transition-colors shadow-[0_12px_40px_rgba(0,0,0,0.45)]';

const ICON_BADGE_CLASS =
  'w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-500/20 via-blue-500/15 to-violet-500/20 border border-sky-400/25 flex items-center justify-center text-sky-300 shrink-0';

const INPUT_CLASS =
  'w-full min-h-[48px] px-3.5 rounded-2xl bg-[#03050B] border border-white/[0.1] text-xs sm:text-sm text-white placeholder:text-slate-500 outline-none focus:border-sky-400/70 transition-colors';

const PRIMARY_BTN_CLASS =
  'min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-500 to-violet-500 hover:brightness-110 active:scale-[0.99] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_4px_20px_rgba(56,189,248,0.25)]';

const SECONDARY_BTN_CLASS =
  'min-h-[48px] px-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-slate-100 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer';

export const SmartControlDashboard: React.FC<SmartControlDashboardProps> = ({
  contacts,
  alarms,
  reminders,
  permissionConsents,
  actionLogs,
  onUpdatePermissionConsent,
  onSaveQuickContact,
  onDeleteQuickContact,
  onLogAction,
  onRequestActionModal,
  onScheduleAlarm,
  onScheduleReminder,
  onAlarmsChange,
  onRemindersChange,
  onOpenTasksModal,
  onSummarizeNotifications,
}) => {
  const isApk = isNativeAndroidApk();
  const hasWebPicker = isWebContactPickerSupported();

  // Technical Android native layer drawer
  const [showTechGuide, setShowTechGuide] = useState(false);

  // 1. App Control state
  const [appSearch, setAppSearch] = useState('');
  const [installedApps, setInstalledApps] = useState<InstalledMobileApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appNotice, setAppNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // 2. Calls state
  const [callSearch, setCallSearch] = useState('');
  const [callMatches, setCallMatches] = useState<QuickContact[]>(contacts);
  const [selectedCallContact, setSelectedCallContact] = useState<QuickContact | null>(contacts[0] || null);
  const [showQuickAddContact, setShowQuickAddContact] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');

  // 3. WhatsApp state
  const [waSearch, setWaSearch] = useState('');
  const [waMatches, setWaMatches] = useState<QuickContact[]>(contacts);
  const [selectedWaContact, setSelectedWaContact] = useState<QuickContact | null>(contacts[0] || null);
  const [waDraftMessage, setWaDraftMessage] = useState('');
  const [isDictatingWa, setIsDictatingWa] = useState(false);
  const [waCloudReady, setWaCloudReady] = useState(false);
  const [contactNotice, setContactNotice] = useState<string | null>(null);

  // 4. Alarms & Reminders state
  const [alarmCommandInput, setAlarmCommandInput] = useState('');
  const [alarmNotice, setAlarmNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // 5. Notifications state
  const [notifAccessGranted, setNotifAccessGranted] = useState(false);
  const [notificationsList, setNotificationsList] = useState<NativeNotificationItem[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [privacyShield, setPrivacyShield] = useState(true);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [notifNotice, setNotifNotice] = useState<string | null>(null);

  // 6. Flashlight, Volume Streams & Maps state
  const [flashlightSupported, setFlashlightSupported] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [activeStream, setActiveStream] = useState<AudioStreamKey>('media');
  const [streamLevels, setStreamLevels] = useState<Record<AudioStreamKey, number>>({
    media: 70,
    ring: 65,
    alarm: 80,
  });
  const [volumeSupported, setVolumeSupported] = useState(false);
  const [mapsQuery, setMapsQuery] = useState('');
  const [deviceNotice, setDeviceNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // 7. Android Settings card notice
  const [settingsNotice, setSettingsNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadStreamVolume = useCallback(
    async (stream: AudioStreamKey) => {
      if (!isApk) return;
      const st = await getDeviceVolumeStatus(stream);
      setVolumeSupported(st.supported);
      if (typeof st.percent === 'number') {
        setStreamLevels((prev) => ({ ...prev, [stream]: st.percent as number }));
      }
    },
    [isApk]
  );

  useEffect(() => {
    void getWhatsAppCloudStatus(false).then((st) => setWaCloudReady(Boolean(st.cloudApiConfigured)));
    if (isApk) {
      void getNotificationAccessStatusNative().then((st) => setNotifAccessGranted(st.enabled));
      void getFlashlightHardwareStatus().then((st) => {
        setFlashlightSupported(st.supported);
        setFlashlightOn(st.enabled);
      });
      void loadStreamVolume('media');
      void loadStreamVolume('ring');
      void loadStreamVolume('alarm');
      setLoadingApps(true);
      void fetchInstalledAndroidApps()
        .then((res) => {
          if (res.apps.length > 0) setInstalledApps(res.apps);
        })
        .finally(() => setLoadingApps(false));
    }
  }, [isApk, loadStreamVolume]);

  useEffect(() => {
    if (!selectedCallContact && contacts.length > 0) setSelectedCallContact(contacts[0]);
    if (!selectedWaContact && contacts.length > 0) setSelectedWaContact(contacts[0]);
  }, [contacts, selectedCallContact, selectedWaContact]);

  // Live contact search for Phone Calls
  useEffect(() => {
    let active = true;
    if (!callSearch.trim()) {
      setCallMatches(contacts);
      return;
    }
    void lookupContactsWithAndroidFallback(callSearch.trim(), contacts, permissionConsents.contacts).then((res) => {
      if (active) setCallMatches(res.matches);
    });
    return () => {
      active = false;
    };
  }, [callSearch, contacts, permissionConsents.contacts]);

  // Live contact search for WhatsApp
  useEffect(() => {
    let active = true;
    if (!waSearch.trim()) {
      setWaMatches(contacts);
      return;
    }
    void lookupContactsWithAndroidFallback(waSearch.trim(), contacts, permissionConsents.contacts).then((res) => {
      if (active) setWaMatches(res.matches);
    });
    return () => {
      active = false;
    };
  }, [waSearch, contacts, permissionConsents.contacts]);

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    if (installedApps.length > 0) {
      const list = q
        ? installedApps.filter(
            (a) => a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
          )
        : installedApps;
      return list.slice(0, 14).map((a) => ({
        id: a.packageName,
        label: a.label,
        packageName: a.packageName,
        requiresNativeApk: true,
      }));
    }
    const base = q
      ? KNOWN_MOBILE_APPS.filter(
          (a) =>
            a.label.toLowerCase().includes(q) ||
            a.aliases.some((al) => al.toLowerCase().includes(q))
        )
      : KNOWN_MOBILE_APPS.slice(0, 8);
    return base.map((a) => ({
      id: a.id,
      label: a.label,
      packageName: a.androidPackage,
      requiresNativeApk: Boolean(a.requiresNativeApk),
    }));
  }, [installedApps, appSearch]);

  const handleLaunchApp = async (label: string, pkg?: string) => {
    setAppNotice(null);
    const res = await launchAppByQuery(label, pkg);
    onLogAction({
      id: `log-${Date.now()}`,
      type: 'open_app',
      target: res.launchedLabel || label,
      summary: `Open ${res.launchedLabel || label}`,
      outcome: res.ok ? 'launched' : 'failed',
      channel: res.channel,
      detail: res.error,
      timestamp: Date.now(),
    });
    if (res.ok) {
      setAppNotice({ type: 'success', text: `${res.launchedLabel || label} launch ho gayi hai.` });
    } else {
      setAppNotice({
        type: 'error',
        text: res.error || `"${label}" is device par available ya install nahi hai.`,
      });
    }
  };

  const handlePickContactFor = async (target: 'call' | 'whatsapp') => {
    setContactNotice(null);
    if (isApk) {
      const picked = await pickNativeAndroidContact();
      if (picked.picked && picked.contact) {
        onUpdatePermissionConsent('contacts', true);
        onSaveQuickContact(picked.contact);
        if (target === 'call') setSelectedCallContact(picked.contact);
        else setSelectedWaContact(picked.contact);
        return;
      }
      if (picked.cancelled) return;
      if (picked.error) {
        setContactNotice(picked.error);
        return;
      }
    }

    if (hasWebPicker) {
      const picked = await pickContactFromDeviceBrowser();
      if (picked) {
        onUpdatePermissionConsent('contacts', true);
        onSaveQuickContact(picked);
        if (target === 'call') setSelectedCallContact(picked);
        else setSelectedWaContact(picked);
        return;
      }
    }

    setContactNotice(
      'Is browser mein Android Contact Picker API available nahi hai. Quick Contact save karne ke liye "+ Add" use karein ya Android APK install karein.'
    );
  };

  const handleSaveManualContact = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newContactName.trim();
    const phone = newContactPhone.trim();
    if (!name || !phone) return;
    const saved: QuickContact = {
      id: `qc-${Date.now()}`,
      name,
      phone,
      updatedAt: Date.now(),
    };
    onSaveQuickContact(saved);
    setSelectedCallContact(saved);
    setSelectedWaContact(saved);
    setNewContactName('');
    setNewContactPhone('');
    setShowQuickAddContact(false);
    setContactNotice(null);
  };

  const handleDictateWhatsAppMessage = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setContactNotice(
        'Browser speech dictation available nahi hai. Message manually type karein ya Live Voice use karein.'
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'ur-PK';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsDictatingWa(true);
      setContactNotice(null);
      rec.onresult = (ev: any) => {
        const spoken = ev?.results?.[0]?.[0]?.transcript || '';
        if (spoken.trim()) {
          setWaDraftMessage((prev) => (prev ? `${prev} ${spoken.trim()}` : spoken.trim()));
        }
      };
      rec.onerror = () => {
        setContactNotice('Voice dictation capture nahi ho saki. Microphone permission check karein.');
        setIsDictatingWa(false);
      };
      rec.onend = () => setIsDictatingWa(false);
      rec.start();
    } catch {
      setIsDictatingWa(false);
    }
  };

  const handleScheduleNaturalAlarmOrReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = alarmCommandInput.trim();
    if (!raw) return;
    setAlarmNotice(null);

    const rem = parseReminderCommand(raw);
    if (rem.isReminderIntent) {
      if (rem.reminder) {
        onScheduleReminder(rem.reminder.title, rem.reminder.date, rem.reminder.time);
        setAlarmCommandInput('');
        setAlarmNotice({
          type: 'success',
          text: `Reminder scheduled: "${rem.reminder.title}" — ${formatAlarmTime12h(
            rem.reminder.time
          )} (${formatAlarmDateLabel(rem.reminder.date)}).`,
        });
        return;
      }
      setAlarmNotice({
        type: 'error',
        text: 'Reminder ka waqt wazeh likhein (misal: "6:30 PM meeting yaad dilao" ya "10 minutes baad").',
      });
      return;
    }

    const normalizedForAlarm = /\balarm|wake\b/i.test(raw) ? raw : `Set alarm for ${raw}`;
    const parsed = parseAlarmCommand(normalizedForAlarm);
    if (parsed.alarm) {
      const newAlarm = createAlarmFromDate(new Date(parsed.alarm.triggerAt), parsed.alarm.label);
      onScheduleAlarm(newAlarm);
      setAlarmCommandInput('');
      if (isApk) {
        const target = new Date(parsed.alarm.triggerAt);
        const nativeRes = await scheduleNativeAndroidAlarm({
          hour: target.getHours(),
          minute: target.getMinutes(),
          label: parsed.alarm.label,
        });
        setAlarmNotice({
          type: 'success',
          text: nativeRes.ok
            ? `Alarm ${formatAlarmTime12h(newAlarm.time)} (${formatAlarmDateLabel(
                newAlarm.date
              )}) URFI aur Android Clock dono mein confirm ho gaya.`
            : `URFI Alarm ${formatAlarmTime12h(newAlarm.time)} set ho gaya. (${nativeRes.error || ''})`,
        });
      } else {
        setAlarmNotice({
          type: 'success',
          text: `URFI Alarm scheduled: ${formatAlarmTime12h(newAlarm.time)} (${formatAlarmDateLabel(
            newAlarm.date
          )}).`,
        });
      }
      return;
    }

    setAlarmNotice({
      type: 'error',
      text: 'Waqt samajh nahi aya. Misal: "Subah 6:30 baje alarm", "15 minutes baad", ya "Remind me at 8 PM".',
    });
  };

  const handleToggleAlarm = (id: string) => {
    if (!onAlarmsChange) return;
    onAlarmsChange(alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const handleDeleteAlarm = (id: string) => {
    if (!onAlarmsChange) return;
    onAlarmsChange(alarms.filter((a) => a.id !== id));
  };

  const handleToggleReminder = (id: string) => {
    if (!onRemindersChange) return;
    onRemindersChange(reminders.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r)));
  };

  const handleDeleteReminder = (id: string) => {
    if (!onRemindersChange) return;
    onRemindersChange(reminders.filter((r) => r.id !== id));
  };

  const handleReadNotifications = async () => {
    setNotifNotice(null);
    if (!permissionConsents.notifications_read) {
      const permRes = await requestPermissionByKey('notifications_read');
      onUpdatePermissionConsent('notifications_read', permRes.granted);
      if (!permRes.granted) {
        setNotifNotice(permRes.message);
        return;
      }
    }
    setLoadingNotifs(true);
    const res = await fetchNativeNotifications();
    setLoadingNotifs(false);
    if (!res.ok) {
      setNotifNotice(res.error || 'Notifications read nahi ho sakin.');
      return;
    }
    setNotifAccessGranted(true);
    setNotificationsList(res.notifications);
    if (res.notifications.length === 0) {
      setNotifNotice('Abhi koi active notification mojood nahi hai.');
    }
  };

  const handleToggleFlashlight = async (nextState: boolean) => {
    setDeviceNotice(null);
    const res = await setDeviceFlashlight(nextState);
    onLogAction({
      id: `log-${Date.now()}`,
      type: 'flashlight',
      target: nextState ? 'Flashlight ON' : 'Flashlight OFF',
      summary: `Flashlight ${nextState ? 'ON' : 'OFF'}`,
      outcome: res.ok ? 'launched' : 'failed',
      channel: res.channel,
      detail: res.error,
      timestamp: Date.now(),
    });
    if (res.ok) {
      setFlashlightOn(res.enabled);
      setDeviceNotice({ type: 'success', text: `Flashlight ${res.enabled ? 'ON' : 'OFF'} ho gayi.` });
    } else {
      setDeviceNotice({ type: 'error', text: res.error || 'Flashlight control unavailable.' });
    }
  };

  const handleApplyVolume = async (
    nextPct: number,
    direction?: 'up' | 'down' | 'mute'
  ) => {
    const clamped = Math.max(0, Math.min(100, nextPct));
    setStreamLevels((prev) => ({ ...prev, [activeStream]: direction === 'mute' ? 0 : clamped }));
    setDeviceNotice(null);
    const res = await setDeviceVolume(
      direction
        ? { stream: activeStream, direction }
        : { stream: activeStream, levelPercent: clamped }
    );
    const streamLabel = STREAM_META.find((s) => s.id === activeStream)?.label || activeStream;
    onLogAction({
      id: `log-${Date.now()}`,
      type: 'volume',
      target: `${streamLabel} Volume`,
      summary: direction ? `${streamLabel} volume ${direction}` : `Set ${streamLabel} volume to ${clamped}%`,
      outcome: res.ok ? 'launched' : 'failed',
      channel: res.channel,
      detail: res.error,
      timestamp: Date.now(),
    });
    if (res.ok) {
      if (typeof res.percent === 'number') {
        setStreamLevels((prev) => ({ ...prev, [activeStream]: res.percent as number }));
      }
      setDeviceNotice({
        type: 'success',
        text: `${streamLabel} volume ${res.percent ?? clamped}% par set ho gaya.`,
      });
    } else {
      setDeviceNotice({ type: 'error', text: res.error || 'Volume change nahi ho saka.' });
    }
  };

  const handleOpenSetting = async (
    key: PendingMobileAction['settingKey'],
    label: string,
    target: 'device' | 'settings' = 'settings'
  ) => {
    const setNotice = target === 'settings' ? setSettingsNotice : setDeviceNotice;
    setNotice(null);
    const res = await executeOpenDeviceSetting(key || 'general');
    onLogAction({
      id: `log-${Date.now()}`,
      type: 'device_setting',
      target: label,
      summary: `Open ${label} settings`,
      outcome: res.ok ? 'launched' : 'failed',
      channel: res.channel,
      detail: res.error,
      timestamp: Date.now(),
    });
    if (res.ok) {
      setNotice({ type: 'success', text: `${label} settings open kar di gayin.` });
    } else {
      setNotice({ type: 'error', text: res.error || `${label} settings open nahi ho sakin.` });
    }
  };

  const handleLaunchMaps = async (mode: 'search' | 'navigate') => {
    setDeviceNotice(null);
    const res = await openGoogleMapsNavigation({ destination: mapsQuery, mode });
    onLogAction({
      id: `log-${Date.now()}`,
      type: 'maps_navigation',
      target: mapsQuery.trim() || 'Google Maps',
      summary: mapsQuery.trim() ? `Maps ${mode}: ${mapsQuery.trim()}` : 'Open Google Maps',
      outcome: res.ok ? 'launched' : 'failed',
      channel: res.channel,
      detail: res.error,
      timestamp: Date.now(),
    });
    if (res.ok) {
      setDeviceNotice({
        type: 'success',
        text: mapsQuery.trim()
          ? `"${mapsQuery.trim()}" ke liye Google Maps khol diya gaya.`
          : 'Google Maps open kar diya gaya.',
      });
    } else {
      setDeviceNotice({ type: 'error', text: res.error || 'Google Maps open nahi ho saka.' });
    }
  };

  const activeVolumePct = streamLevels[activeStream];
  const activeAlarmsCount = alarms.filter((a) => a.enabled).length;
  const activeRemindersCount = reminders.filter((r) => !r.completed).length;

  return (
    <div className="space-y-5 pb-10">
      {/* Hero Status & Security Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1224] via-[#070B14] to-[#0A081C] border border-sky-400/20 p-5 sm:p-6 space-y-4 shadow-[0_16px_60px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-sky-500/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-violet-500/10 blur-3xl"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500/25 via-blue-500/20 to-violet-500/25 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                  Smart Control Center
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isApk
                      ? 'bg-sky-500/15 text-sky-200 border-sky-400/40'
                      : 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                  }`}
                >
                  {isApk ? 'Android Native APK' : 'Browser Sandbox'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed">
                {isApk
                  ? 'Native Android bridge active — apps, contacts, calls, notifications, flashlight, audio streams aur Android settings direct chalti hain.'
                  : 'Browser mode mein sirf supported URL actions (WhatsApp link, Dialer tel:, Google Maps, URFI Alarms) chalte hain. OS hardware APIs Android APK mein active hoti hain.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTechGuide((v) => !v)}
            className={`${SECONDARY_BTN_CLASS} shrink-0`}
          >
            <Code2 className="w-4 h-4 text-sky-300" />
            <span>Native Bridge</span>
            {showTechGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Status Chips */}
        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            {
              label: 'Installed Apps',
              value: isApk ? `${installedApps.length || 0} Ready` : 'APK Mode',
              active: isApk && installedApps.length > 0,
            },
            {
              label: 'Notifications',
              value: isApk ? (notifAccessGranted ? 'Allowed' : 'Pending') : 'APK Only',
              active: isApk && notifAccessGranted,
            },
            {
              label: 'Flashlight',
              value: isApk ? (flashlightSupported ? (flashlightOn ? 'ON' : 'OFF') : 'N/A') : 'APK Only',
              active: isApk && flashlightOn,
            },
            {
              label: 'Schedules',
              value: `${activeAlarmsCount}A · ${activeRemindersCount}R`,
              active: activeAlarmsCount + activeRemindersCount > 0,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="px-3.5 py-2.5 rounded-2xl bg-black/45 border border-white/[0.07] flex items-center justify-between gap-2"
            >
              <span className="text-[11px] text-slate-400 truncate">{stat.label}</span>
              <span
                className={`text-[11px] font-mono font-semibold shrink-0 ${
                  stat.active ? 'text-cyan-300' : 'text-slate-300'
                }`}
              >
                {stat.value}
              </span>
            </div>
          ))}
        </div>

        {showTechGuide && (
          <div className="relative p-4 rounded-2xl bg-black/60 border border-white/[0.08] text-xs text-slate-300 space-y-2 leading-relaxed">
            <p className="font-semibold text-white">
              Android Native Integration Layer (<span className="font-mono text-sky-300">android/</span>):
            </p>
            <ul className="list-disc pl-4 space-y-1.5 text-[11px] text-slate-300/90">
              <li>
                <span className="text-white font-medium">App Control:</span>{' '}
                <span className="font-mono text-sky-200">PackageManager</span> + Android 11+{' '}
                <span className="font-mono text-sky-200">&lt;queries&gt;</span> manifest declarations.
              </li>
              <li>
                <span className="text-white font-medium">Calls &amp; Contacts:</span>{' '}
                Zero-permission <span className="font-mono text-sky-200">ContactsContract</span> picker +{' '}
                <span className="font-mono text-sky-200">Intent.ACTION_DIAL</span> with confirmation.
              </li>
              <li>
                <span className="text-white font-medium">Notifications Shield:</span>{' '}
                <span className="font-mono text-sky-200">UrfiNotificationListenerService</span> merges live status-bar alerts and masks OTPs/PINs/banking content.
              </li>
              <li>
                <span className="text-white font-medium">Hardware &amp; Intents:</span>{' '}
                <span className="font-mono text-sky-200">CameraManager.TorchCallback</span>,{' '}
                <span className="font-mono text-sky-200">AudioManager</span> multi-stream controls,{' '}
                <span className="font-mono text-sky-200">AlarmClock.ACTION_SET_ALARM</span>, and{' '}
                <span className="font-mono text-sky-200">Settings.ACTION_*</span> shortcuts.
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* 7 Separate Dedicated Module Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {/* 1. INSTALLED APPS CONTROL */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <AppWindow className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  Installed Apps Control
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  {installedApps.length > 0
                    ? `${installedApps.length} installed apps detected`
                    : 'Search aur launch karein (real status check)'}
                </p>
              </div>
            </div>
            {isApk && (
              <button
                type="button"
                onClick={() => {
                  setLoadingApps(true);
                  void fetchInstalledAndroidApps()
                    .then((res) => {
                      if (res.apps.length > 0) setInstalledApps(res.apps);
                      if (res.error) setAppNotice({ type: 'error', text: res.error });
                    })
                    .finally(() => setLoadingApps(false));
                }}
                className="min-h-[48px] min-w-[48px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] flex items-center justify-center text-sky-300 cursor-pointer shrink-0"
                aria-label="Refresh installed apps"
              >
                <RefreshCw className={`w-4 h-4 ${loadingApps ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="App search (YouTube, WhatsApp, Calculator)..."
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            {appSearch.trim() && (
              <button
                type="button"
                onClick={() => void handleLaunchApp(appSearch.trim())}
                className={`${PRIMARY_BTN_CLASS} shrink-0`}
              >
                Launch
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
            {filteredApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => void handleLaunchApp(app.label, app.packageName)}
                className="min-h-[48px] px-3.5 rounded-2xl bg-black/50 hover:bg-sky-500/10 border border-white/[0.08] hover:border-sky-400/35 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="text-xs font-medium text-slate-100 truncate">{app.label}</span>
                {!isApk && app.requiresNativeApk && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-200 border border-amber-400/30 shrink-0 font-mono">
                    APK
                  </span>
                )}
              </button>
            ))}
            {filteredApps.length === 0 && (
              <p className="col-span-2 text-xs text-slate-400 py-3 px-1">
                "{appSearch}" list mein nahi mili — "Launch" dabakar package availability check karein.
              </p>
            )}
          </div>

          {appNotice && (
            <div
              className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
                appNotice.type === 'success'
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
              }`}
            >
              {appNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{appNotice.text}</span>
            </div>
          )}
        </section>

        {/* 2. CONTACTS & PHONE CALLS */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <PhoneCall className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  Contacts &amp; Phone Calls
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  Picker, live search aur call se pehle confirmation
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowQuickAddContact((v) => !v)}
                className="min-h-[48px] min-w-[48px] rounded-2xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] flex items-center justify-center text-slate-200 cursor-pointer"
                aria-label="Add quick contact"
                title="Add quick contact"
              >
                <UserPlus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handlePickContactFor('call')}
                className="min-h-[48px] px-3 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Contact className="w-4 h-4" />
                <span>Pick</span>
              </button>
            </div>
          </div>

          {showQuickAddContact && (
            <form
              onSubmit={handleSaveManualContact}
              className="p-3 rounded-2xl bg-black/55 border border-sky-400/25 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="Contact name (e.g. Ali)"
                  className={INPUT_CLASS}
                />
                <input
                  type="tel"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="Phone number (+92...)"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickAddContact(false)}
                  className={SECONDARY_BTN_CLASS}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newContactName.trim() || !newContactPhone.trim()}
                  className={PRIMARY_BTN_CLASS}
                >
                  Save Contact
                </button>
              </div>
            </form>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={callSearch}
              onChange={(e) => setCallSearch(e.target.value)}
              placeholder="Contact search karein (naam ya number)..."
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>

          {callMatches.length > 0 ? (
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
              {callMatches.slice(0, 8).map((c) => {
                const active = selectedCallContact?.id === c.id;
                return (
                  <div
                    key={c.id}
                    className={`rounded-2xl border inline-flex items-center overflow-hidden ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/60 text-white'
                        : 'bg-black/45 border-white/[0.08] text-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCallContact(c)}
                      className="min-h-[48px] px-3.5 text-xs font-medium cursor-pointer"
                    >
                      {c.name}
                    </button>
                    {onDeleteQuickContact && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteQuickContact(c.id);
                          if (selectedCallContact?.id === c.id) setSelectedCallContact(null);
                          if (selectedWaContact?.id === c.id) setSelectedWaContact(null);
                        }}
                        className="min-h-[48px] min-w-[40px] px-2 flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                        aria-label={`Remove ${c.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              Koi matching contact nahi mila. "Pick" ya "+ Add" se contact save karein.
            </p>
          )}

          {selectedCallContact && (
            <div className="p-3.5 rounded-2xl bg-black/50 border border-white/[0.08] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-white truncate">
                  {selectedCallContact.name}
                </p>
                <p className="text-xs font-mono text-slate-400 truncate">
                  {selectedCallContact.phone}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10px] font-semibold text-sky-200 shrink-0">
                Confirm First
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              onRequestActionModal({
                id: `act-${Date.now()}`,
                type: 'call',
                originalQuery: selectedCallContact
                  ? `Call ${selectedCallContact.name}`
                  : 'Place phone call',
                recipientName: selectedCallContact?.name || '',
                phoneNumber: selectedCallContact?.phone || '',
                permissionRequired: 'phone_calls',
                createdAt: Date.now(),
              })
            }
            className={`w-full ${PRIMARY_BTN_CLASS}`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>
              {selectedCallContact
                ? `Review & Call ${selectedCallContact.name}`
                : 'Select Contact & Dial'}
            </span>
          </button>
        </section>

        {/* 3. WHATSAPP MESSAGING */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <MessageCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  WhatsApp Messaging
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  {waCloudReady
                    ? 'Cloud API Verified + Android App Intent'
                    : 'Contact Picker, Voice Dictation & Confirmation'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handlePickContactFor('whatsapp')}
              className="min-h-[48px] px-3 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Contact className="w-4 h-4" />
              <span>Pick</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={waSearch}
              onChange={(e) => setWaSearch(e.target.value)}
              placeholder="Recipient search karein..."
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>

          {waMatches.length > 0 && (
            <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
              {waMatches.slice(0, 6).map((c) => {
                const active = selectedWaContact?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedWaContact(c)}
                    className={`min-h-[48px] px-3.5 rounded-2xl border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/60 text-white'
                        : 'bg-black/45 border-white/[0.08] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={waDraftMessage}
              onChange={(e) => setWaDraftMessage(e.target.value)}
              placeholder="Message likhein ya mic se Urdu/English bolein..."
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={handleDictateWhatsAppMessage}
              className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border cursor-pointer shrink-0 transition-colors ${
                isDictatingWa
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 animate-pulse'
                  : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.1] text-sky-300'
              }`}
              title="Dictate WhatsApp message by voice"
              aria-label="Dictate WhatsApp message"
            >
              <Mic className="w-5 h-5" />
            </button>
          </div>

          {contactNotice && (
            <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-2xl p-3 leading-relaxed">
              {contactNotice}
            </p>
          )}

          <button
            type="button"
            onClick={() =>
              onRequestActionModal({
                id: `act-${Date.now()}`,
                type: 'whatsapp',
                originalQuery: `WhatsApp ${selectedWaContact?.name || ''}`,
                recipientName: selectedWaContact?.name || '',
                phoneNumber: selectedWaContact?.phone || '',
                messageBody: waDraftMessage.trim(),
                workflowStep:
                  selectedWaContact?.phone && waDraftMessage.trim()
                    ? 'awaiting_confirmation'
                    : selectedWaContact?.phone
                    ? 'awaiting_message'
                    : 'awaiting_contact',
                permissionRequired: 'contacts',
                createdAt: Date.now(),
              })
            }
            className={`w-full ${PRIMARY_BTN_CLASS}`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Review &amp; Confirm WhatsApp</span>
          </button>
        </section>

        {/* 4. ALARMS & REMINDERS */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <AlarmClock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  Alarms &amp; Reminders
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  {activeAlarmsCount} alarms · {activeRemindersCount} reminders active
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenTasksModal('alarms')}
              className={`${SECONDARY_BTN_CLASS} shrink-0`}
            >
              Manage All
            </button>
          </div>

          <form onSubmit={handleScheduleNaturalAlarmOrReminder} className="flex gap-2">
            <input
              type="text"
              value={alarmCommandInput}
              onChange={(e) => setAlarmCommandInput(e.target.value)}
              placeholder='e.g. "Subah 6:30 alarm" ya "5 PM dawai yaad dilao"'
              className={INPUT_CLASS}
            />
            <button
              type="submit"
              disabled={!alarmCommandInput.trim()}
              className={`${PRIMARY_BTN_CLASS} shrink-0`}
            >
              Set
            </button>
          </form>

          {/* Inline Active Alarms */}
          <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
            {alarms.slice(0, 3).map((a) => (
              <div
                key={a.id}
                className="pl-3.5 pr-1.5 py-1.5 rounded-2xl bg-black/50 border border-white/[0.08] flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-medium truncate ${
                      a.enabled ? 'text-white' : 'text-slate-500 line-through'
                    }`}
                  >
                    {a.label}
                  </p>
                  <p className="text-[11px] font-mono text-sky-300">
                    {formatAlarmTime12h(a.time)} · {formatAlarmDateLabel(a.date)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onAlarmsChange && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleAlarm(a.id)}
                        className={`min-h-[48px] px-3 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                          a.enabled
                            ? 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                            : 'bg-white/[0.04] border-white/[0.1] text-slate-400'
                        }`}
                      >
                        {a.enabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAlarm(a.id)}
                        className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                        aria-label={`Delete alarm ${a.label}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}

            {/* Inline Pending Reminders */}
            {reminders.filter((r) => !r.completed).slice(0, 2).map((r) => (
              <div
                key={r.id}
                className="pl-3.5 pr-1.5 py-1.5 rounded-2xl bg-violet-500/[0.06] border border-violet-400/20 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-violet-100 truncate">{r.title}</p>
                  <p className="text-[11px] font-mono text-violet-300/90">
                    {formatAlarmTime12h(r.time)} · {formatAlarmDateLabel(r.date)}
                  </p>
                </div>
                {onRemindersChange && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleReminder(r.id)}
                      className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-violet-200 hover:bg-violet-500/20 cursor-pointer"
                      aria-label={`Complete reminder ${r.title}`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteReminder(r.id)}
                      className="min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-300 cursor-pointer"
                      aria-label={`Delete reminder ${r.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}

            {alarms.length === 0 && reminders.filter((r) => !r.completed).length === 0 && (
              <p className="text-xs text-slate-400 py-2">
                Koi active alarm ya reminder nahi hai. Upar natural Urdu ya English command likhein.
              </p>
            )}
          </div>

          {alarmNotice && (
            <div
              className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
                alarmNotice.type === 'success'
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
              }`}
            >
              {alarmNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{alarmNotice.text}</span>
            </div>
          )}
        </section>

        {/* 5. NOTIFICATION ACCESS (PRIVACY SHIELD) */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <BellRing className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  Notification Access
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  {isApk
                    ? notifAccessGranted
                      ? 'Android Listener Active'
                      : 'Explicit Permission Pending'
                    : 'Android APK Notification Access required'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPrivacyShield((v) => !v)}
              className={`min-h-[48px] px-3 rounded-2xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                privacyShield
                  ? 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                  : 'bg-white/[0.04] border-white/[0.1] text-slate-400'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{privacyShield ? 'Shield ON' : 'Shield OFF'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleReadNotifications()}
              disabled={loadingNotifs}
              className={`flex-1 ${PRIMARY_BTN_CLASS}`}
            >
              <BellRing className="w-4 h-4" />
              <span>{loadingNotifs ? 'Reading...' : 'Read Notifications'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void handleOpenSetting('notification_access', 'Notification Access', 'settings')
              }
              className={SECONDARY_BTN_CLASS}
            >
              <Settings2 className="w-4 h-4 text-sky-300" />
              <span>Access Settings</span>
            </button>
          </div>

          {notificationsList.length > 0 && (
            <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
              {notificationsList.slice(0, 6).map((n, idx) => {
                const key = `${n.packageName}-${n.timestamp}-${idx}`;
                const { maskedText, isSensitive } = redactSensitiveNotificationText(
                  n.text || '',
                  n.packageName
                );
                const revealed = Boolean(revealedKeys[key]);
                return (
                  <div
                    key={key}
                    className="p-3 rounded-2xl bg-black/50 border border-white/[0.08] space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-sky-300">{n.appName}</span>
                      {isSensitive && privacyShield && (
                        <button
                          type="button"
                          onClick={() => setRevealedKeys((p) => ({ ...p, [key]: !p[key] }))}
                          className="min-h-[48px] px-2 -my-3 text-[11px] text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{revealed ? 'Hide' : 'Reveal'}</span>
                        </button>
                      )}
                    </div>
                    {n.title && <p className="font-medium text-white">{n.title}</p>}
                    {n.text && (
                      <p className="text-slate-300 text-[11px] leading-relaxed">
                        {privacyShield && isSensitive && !revealed ? maskedText : n.text}
                      </p>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  const safeDigest = notificationsList
                    .slice(0, 6)
                    .map((n, idx) => {
                      const key = `${n.packageName}-${n.timestamp}-${idx}`;
                      const { maskedText, isSensitive } = redactSensitiveNotificationText(
                        n.text || '',
                        n.packageName
                      );
                      const txt =
                        privacyShield && isSensitive && !revealedKeys[key] ? maskedText : n.text;
                      return `- [${n.appName}] ${n.title}: ${txt}`;
                    })
                    .join('\n');
                  onSummarizeNotifications(
                    `Mere liye in notifications ka mukhtasar aur safe khulasa bata dein:\n${safeDigest}`
                  );
                }}
                className="w-full min-h-[48px] rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Summarize Safely with URFI AI</span>
              </button>
            </div>
          )}

          {notifNotice && (
            <p className="text-xs text-amber-200 bg-amber-500/10 border border-amber-400/25 rounded-2xl p-3 leading-relaxed">
              {notifNotice}
            </p>
          )}
        </section>

        {/* 6. FLASHLIGHT & SUPPORTED DEVICE CONTROLS */}
        <section className={CARD_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className={ICON_BADGE_CLASS}>
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                  Flashlight &amp; Device Controls
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  Torch, Multi-Stream Volume &amp; Google Maps
                </p>
              </div>
            </div>
            <ShieldCheck className="w-5 h-5 text-sky-300 shrink-0" />
          </div>

          {/* Flashlight Toggle */}
          <button
            type="button"
            onClick={() => void handleToggleFlashlight(!flashlightOn)}
            className={`w-full min-h-[52px] px-4 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between transition-all cursor-pointer ${
              flashlightOn
                ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 border-cyan-300 shadow-[0_0_28px_rgba(34,211,238,0.35)]'
                : 'bg-black/50 hover:bg-white/[0.06] border-white/[0.1] text-white'
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Flashlight className="w-5 h-5" />
              <span>Camera Flashlight</span>
            </span>
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-black/25">
              {isApk ? (flashlightSupported ? (flashlightOn ? 'ON' : 'OFF') : 'UNSUPPORTED') : 'APK'}
            </span>
          </button>

          {/* Audio Volume Stream Selector & Controls */}
          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/[0.08] space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {STREAM_META.map((st) => {
                const active = activeStream === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setActiveStream(st.id);
                      void loadStreamVolume(st.id);
                    }}
                    className={`min-h-[48px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/55 text-white'
                        : 'bg-white/[0.03] border-white/[0.06] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleApplyVolume(activeVolumePct - 10, 'down')}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Decrease volume"
              >
                <Minus className="w-4 h-4" />
              </button>
              <div className="flex-1 flex items-center gap-2 px-1">
                {activeVolumePct === 0 ? (
                  <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                ) : activeVolumePct < 50 ? (
                  <Volume1 className="w-4 h-4 text-sky-300 shrink-0" />
                ) : (
                  <Volume2 className="w-4 h-4 text-sky-300 shrink-0" />
                )}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeVolumePct}
                  onChange={(e) => void handleApplyVolume(Number(e.target.value))}
                  className="flex-1 accent-sky-400 cursor-pointer"
                  aria-label={`${activeStream} volume slider`}
                />
                <span className="text-xs font-mono text-sky-200 w-9 text-right">
                  {volumeSupported || isApk ? `${activeVolumePct}%` : 'APK'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleApplyVolume(activeVolumePct + 10, 'up')}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Increase volume"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleApplyVolume(0, 'mute')}
                className="min-h-[48px] min-w-[48px] rounded-xl bg-white/[0.05] hover:bg-rose-500/20 border border-white/[0.1] flex items-center justify-center text-slate-200 hover:text-rose-200 cursor-pointer shrink-0"
                aria-label="Mute volume"
              >
                <VolumeX className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Google Maps & Navigation */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mapsQuery}
                onChange={(e) => setMapsQuery(e.target.value)}
                placeholder="Destination for Google Maps navigation..."
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleLaunchMaps(mapsQuery.trim() ? 'navigate' : 'search')}
              className={`${PRIMARY_BTN_CLASS} shrink-0`}
            >
              <Navigation className="w-4 h-4" />
              <span>Maps</span>
            </button>
          </div>

          {deviceNotice && (
            <div
              className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
                deviceNotice.type === 'success'
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
              }`}
            >
              {deviceNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{deviceNotice.text}</span>
            </div>
          )}
        </section>
      </div>

      {/* 7. DEDICATED ANDROID SETTINGS SHORTCUTS CARD (Full Width OLED Grid) */}
      <section className={CARD_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={ICON_BADGE_CLASS}>
              <Settings className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                Android Settings Shortcuts
              </h2>
              <p className="text-xs text-slate-400 truncate">
                System pages safely Android Intents ke zariye open karein
              </p>
            </div>
          </div>
          {!isApk && (
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/30 text-[11px] font-semibold text-amber-200">
              Android APK Only
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {SETTINGS_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => void handleOpenSetting(item.key, item.label, 'settings')}
                className="min-h-[64px] p-3 rounded-2xl bg-black/50 hover:bg-sky-500/10 border border-white/[0.08] hover:border-sky-400/35 text-left flex items-center gap-3 transition-colors cursor-pointer"
              >
                <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-sky-300 shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{item.label}</p>
                  <p className="text-[11px] text-slate-400 truncate">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() =>
              void handleOpenSetting('notification_access', 'Notification Access', 'settings')
            }
            className={SECONDARY_BTN_CLASS}
          >
            <BellRing className="w-4 h-4 text-sky-300" />
            <span>Notification Access</span>
          </button>
          <button
            type="button"
            onClick={() => void handleOpenSetting('date_time', 'Date & Time', 'settings')}
            className={SECONDARY_BTN_CLASS}
          >
            <CalendarClock className="w-4 h-4 text-violet-300" />
            <span>Date &amp; Time</span>
          </button>
          <button
            type="button"
            onClick={() => void handleOpenSetting('accessibility', 'Accessibility', 'settings')}
            className={SECONDARY_BTN_CLASS}
          >
            <Accessibility className="w-4 h-4 text-cyan-300" />
            <span>Accessibility</span>
          </button>
          <button
            type="button"
            onClick={() => void handleOpenSetting('app_info', 'URFI App Info', 'settings')}
            className={`${SECONDARY_BTN_CLASS} sm:col-span-3`}
          >
            <Info className="w-4 h-4 text-sky-300" />
            <span>Open URFI AI App Info &amp; System Permissions</span>
          </button>
        </div>

        {settingsNotice && (
          <div
            className={`p-3 rounded-2xl border text-xs flex items-start gap-2.5 ${
              settingsNotice.type === 'success'
                ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
            }`}
          >
            {settingsNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{settingsNotice.text}</span>
          </div>
        )}
      </section>

      {/* Recent Device Control Activity Log */}
      {actionLogs.length > 0 && (
        <section className={CARD_CLASS}>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
            Recent Device Control Activity
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
            {actionLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="px-3.5 py-2.5 rounded-2xl bg-black/50 border border-white/[0.07] flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white truncate">{log.summary}</p>
                  {log.detail && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{log.detail}</p>
                  )}
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase shrink-0 border ${
                    log.outcome === 'failed'
                      ? 'bg-rose-500/15 text-rose-200 border-rose-400/30'
                      : log.outcome === 'cancelled'
                      ? 'bg-white/[0.05] text-slate-400 border-white/[0.1]'
                      : 'bg-sky-500/15 text-sky-200 border-sky-400/30'
                  }`}
                >
                  {log.outcome}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default SmartControlDashboard;
