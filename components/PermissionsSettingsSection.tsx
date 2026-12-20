import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  CheckCircle2,
  Link2,
  MessageCircle,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  MobileActionLog,
  PermissionConsentMap,
  PermissionKey,
  PermissionRuntimeStatus,
  QuickContact,
  UserLanguage,
  WakeWordConfig,
} from '../types';
import {
  PERMISSION_CATALOG,
  getAllPermissionStatuses,
  requestMicrophonePermission,
  requestPermissionByKey,
  setPermissionConsent,
} from '../services/permissionService';
import {
  WhatsAppCloudStatusResult,
  checkWhatsAppDeliveryStatus,
  executeOpenDeviceSetting,
  getWhatsAppCloudStatus,
  isNativeAndroidApk,
  isWebContactPickerSupported,
  pickContactFromDeviceBrowser,
  pickNativeAndroidContact,
  searchNativeAndroidContacts,
} from '../services/androidBridgeService';
import { WakeWordSettingsSection } from './WakeWordSettingsSection';

interface PermissionsSettingsSectionProps {
  permissionConsents: PermissionConsentMap;
  onUpdatePermissionConsent: (key: PermissionKey, granted: boolean) => void;
  quickContacts: QuickContact[];
  onSaveQuickContact: (contact: QuickContact) => void;
  onDeleteQuickContact: (id: string) => void;
  actionLogs: MobileActionLog[];
  onUpdateActionLog?: (id: string, patch: Partial<MobileActionLog>) => void;
  wakeWordConfig: WakeWordConfig;
  wakeWordStatus: string;
  onChangeWakeWordConfig: (next: WakeWordConfig) => void;
  language: UserLanguage;
  onOpenDriveModal: () => void;
}

const STATUS_BADGE: Record<
  PermissionRuntimeStatus,
  { label: string; cls: string }
> = {
  granted: {
    label: 'Granted',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  },
  prompt: {
    label: 'Ask Needed',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  denied: {
    label: 'Denied',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  },
  'apk-required': {
    label: 'Android APK Required',
    cls: 'bg-white/5 text-[var(--urfi-text-muted)] border-[var(--urfi-border)]',
  },
  unsupported: {
    label: 'Unsupported',
    cls: 'bg-white/5 text-[var(--urfi-text-muted)] border-[var(--urfi-border)]',
  },
};

export const PermissionsSettingsSection: React.FC<PermissionsSettingsSectionProps> = ({
  permissionConsents,
  onUpdatePermissionConsent,
  quickContacts,
  onSaveQuickContact,
  onDeleteQuickContact,
  actionLogs,
  onUpdateActionLog,
  wakeWordConfig,
  wakeWordStatus,
  onChangeWakeWordConfig,
  language,
  onOpenDriveModal,
}) => {
  const [statuses, setStatuses] = useState<Record<PermissionKey, PermissionRuntimeStatus>>({
    microphone: permissionConsents.microphone ? 'granted' : 'prompt',
    contacts: permissionConsents.contacts ? 'granted' : 'prompt',
    phone_calls: permissionConsents.phone_calls ? 'granted' : 'prompt',
    app_launcher: permissionConsents.app_launcher ? 'granted' : 'prompt',
    notifications_post: permissionConsents.notifications_post ? 'granted' : 'prompt',
    notifications_read: 'apk-required',
  });
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAlias, setContactAlias] = useState('');
  const [cloudStatus, setCloudStatus] = useState<WhatsAppCloudStatusResult | null>(null);
  const [checkingCloud, setCheckingCloud] = useState(false);
  const [verifyingLogId, setVerifyingLogId] = useState<string | null>(null);

  const isApk = isNativeAndroidApk();
  const hasWebPicker = isWebContactPickerSupported();

  const refreshStatuses = async () => {
    const next = await getAllPermissionStatuses();
    setStatuses(next);
  };

  const verifyCloudApiStatus = async () => {
    setCheckingCloud(true);
    try {
      const res = await getWhatsAppCloudStatus(true);
      setCloudStatus(res);
    } finally {
      setCheckingCloud(false);
    }
  };

  useEffect(() => {
    void refreshStatuses();
  }, [permissionConsents]);

  useEffect(() => {
    void verifyCloudApiStatus();
  }, []);

  const handleRequestPermission = async (key: PermissionKey) => {
    const res = await requestPermissionByKey(key);
    onUpdatePermissionConsent(key, res.granted);
    setFeedbackMsg(res.message);
    await refreshStatuses();
  };

  const handleRevokeConsent = async (key: PermissionKey) => {
    setPermissionConsent(key, false);
    onUpdatePermissionConsent(key, false);
    if (key === 'microphone' && wakeWordConfig.enabled) {
      onChangeWakeWordConfig({ ...wakeWordConfig, enabled: false });
    }
    setFeedbackMsg(`${key} permission consent band kar di gayi hai.`);
    await refreshStatuses();
  };

  const handleWakeWordChange = async (next: WakeWordConfig) => {
    if (next.enabled && !wakeWordConfig.enabled) {
      const micRes = await requestMicrophonePermission();
      onUpdatePermissionConsent('microphone', micRes.granted);
      await refreshStatuses();
      if (!micRes.granted) {
        setFeedbackMsg(
          'Wake-Word "Hey Urfi" sirf Microphone permission milne ke baad hi on ho sakta hai.'
        );
        return;
      }
    }
    onChangeWakeWordConfig(next);
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    onSaveQuickContact({
      id: `qc-${Date.now()}`,
      name: contactName.trim(),
      phone: contactPhone.trim(),
      alias: contactAlias.trim() || undefined,
      whatsappEnabled: true,
      source: 'manual',
      updatedAt: Date.now(),
    });
    setContactName('');
    setContactPhone('');
    setContactAlias('');
    setFeedbackMsg('Contact Quick Directory mein save ho gaya.');
  };

  const handleImportContact = async () => {
    if (isApk) {
      const picked = await pickNativeAndroidContact();
      if (picked.picked && picked.contact) {
        onSaveQuickContact(picked.contact);
        setFeedbackMsg(`${picked.contact.name} (${picked.contact.phone}) Android Contacts se import ho gaya.`);
        return;
      }
      if (picked.cancelled) return;

      const permRes = await requestPermissionByKey('contacts');
      onUpdatePermissionConsent('contacts', permRes.granted);
      await refreshStatuses();
      if (!permRes.granted) {
        setFeedbackMsg(permRes.message);
        return;
      }
      const res = await searchNativeAndroidContacts('');
      if (!res.permissionGranted) {
        setFeedbackMsg('Android Contacts permission allow karein taa ke contacts import ho sakein.');
        return;
      }
      res.contacts.slice(0, 15).forEach((c) => onSaveQuickContact(c));
      setFeedbackMsg(
        res.contacts.length > 0
          ? `${Math.min(15, res.contacts.length)} contacts phone se sync ho gaye.`
          : 'Phone par koi contacts nahi mile.'
      );
      return;
    }

    if (!permissionConsents.contacts) {
      await handleRequestPermission('contacts');
    }

    if (hasWebPicker) {
      const picked = await pickContactFromDeviceBrowser();
      if (picked) {
        onSaveQuickContact(picked);
        setFeedbackMsg(`${picked.name} import ho gaya.`);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. PERMISSIONS & TRANSPARENCY CENTER */}
      <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[var(--urfi-accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">
                Permission Management
              </h2>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                URFI sirf aap ki wazeh ijazat ke baad hi Mic, Contacts, Calls aur Notifications use karti hai
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refreshStatuses()}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
            <span>Refresh Status</span>
          </button>
        </div>

        {feedbackMsg && (
          <div className="p-3 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-xs text-[var(--urfi-text)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
            <span>{feedbackMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PERMISSION_CATALOG.map((item) => {
            const st = statuses[item.key] || 'prompt';
            const badge = STATUS_BADGE[st];
            const isConsented = permissionConsents[item.key];

            return (
              <div
                key={item.key}
                className="p-4 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">
                      {item.title}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                    {item.rationale}
                  </p>
                  {item.androidPermission && (
                    <p className="text-[10px] font-mono text-[var(--urfi-text-muted)] opacity-75">
                      Android API: {item.androidPermission}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  {item.key === 'notifications_read' && isApk ? (
                    <button
                      type="button"
                      onClick={() => void executeOpenDeviceSetting('notification_access')}
                      className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold cursor-pointer"
                    >
                      Open Android Notification Access
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRequestPermission(item.key)}
                      className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] text-xs font-semibold cursor-pointer"
                    >
                      {st === 'granted' ? 'Re-verify Access' : 'Grant Permission'}
                    </button>
                  )}

                  {isConsented && (
                    <button
                      type="button"
                      onClick={() => void handleRevokeConsent(item.key)}
                      className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-[var(--urfi-border)] text-xs text-rose-400 cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Opt-In Wake Word Control */}
        <WakeWordSettingsSection
          config={wakeWordConfig}
          onChangeConfig={(next) => void handleWakeWordChange(next)}
          isListeningNow={wakeWordStatus === 'listening'}
          language={language === 'ur' ? 'ur' : language === 'en' ? 'en' : 'roman-ur'}
        />
      </section>

      {/* 2. CONNECTED SERVICES & ANDROID APK BRIDGE */}
      <section className="rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link2 className="w-4 h-4 text-[var(--urfi-accent)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--urfi-text)]">
                Connected Services &amp; Android Bridge
              </h2>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                WhatsApp, Phone Dialer, Installed Apps, Accessibility Bridge aur APK packaging status
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-[11px] font-medium text-[var(--urfi-accent)]">
            {isApk ? 'Native Android APK' : 'Web + APK Bridge Ready'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--urfi-text)]">
                <MessageCircle className="w-4 h-4 text-[var(--urfi-accent)]" />
                <span>WhatsApp Integration</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border ${
                  cloudStatus?.cloudApiConfigured && cloudStatus?.tokenValid === false
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                    : cloudStatus?.cloudApiConfigured && cloudStatus?.tokenValid
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                }`}
              >
                {checkingCloud
                  ? 'Checking...'
                  : cloudStatus?.cloudApiConfigured && cloudStatus?.tokenValid === false
                  ? 'Token Invalid'
                  : cloudStatus?.cloudApiConfigured && cloudStatus?.tokenValid
                  ? 'Cloud API Verified'
                  : 'Standard Intent'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {cloudStatus?.cloudApiConfigured && cloudStatus?.tokenValid
                ? `${cloudStatus.verifiedName || 'Verified Business'} (${cloudStatus.displayPhoneNumber || 'Graph API'}) · ${
                    cloudStatus.webhookConfigured ? 'Webhook Ready' : 'Webhook Not Set'
                  }`
                : cloudStatus?.verificationError
                ? cloudStatus.verificationError
                : isApk
                ? 'Active via Android Intent + com.whatsapp package.'
                : 'Active via wa.me deep link + confirmation gate.'}
            </p>
            <button
              type="button"
              onClick={() => void verifyCloudApiStatus()}
              disabled={checkingCloud}
              className="text-[10px] font-semibold text-[var(--urfi-accent)] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${checkingCloud ? 'animate-spin' : ''}`} />
              <span>Verify Cloud API</span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--urfi-text)]">
              <PhoneCall className="w-4 h-4 text-[var(--urfi-accent)]" />
              <span>Phone Calls &amp; Apps</span>
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {isApk
                ? 'Active via Android ACTION_DIAL & PackageManager.'
                : 'Active via tel: links & official app web URLs.'}
            </p>
          </div>

          <div
            data-testid="device-control-accessibility-bridge"
            className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--urfi-text)]">
                <Accessibility className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                <span>Accessibility Bridge</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-medium border shrink-0 ${
                  isApk
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-white/5 text-[var(--urfi-text-muted)] border-[var(--urfi-border)]'
                }`}
              >
                {isApk ? 'APK Bridge' : 'APK Required'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {isApk
                ? 'Device Accessibility settings khol kar screen control access manage karein.'
                : 'Browser preview mein OS Accessibility available nahi — installed Android APK mein khulega.'}
            </p>
            <button
              type="button"
              onClick={async () => {
                const res = await executeOpenDeviceSetting('accessibility');
                setFeedbackMsg(
                  res.ok
                    ? res.channel === 'capacitor-android'
                      ? 'Android Accessibility settings khol di gayi hain.'
                      : 'Browser mode mein Android Accessibility settings open nahi ho sakti; APK install karein.'
                    : res.error || 'Accessibility settings nahi khul sakin.'
                );
              }}
              className="min-h-[32px] text-[10px] font-semibold text-[var(--urfi-accent)] inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              <span>{isApk ? 'Open Accessibility Settings' : 'Check APK Requirement'}</span>
            </button>
          </div>
        </div>

        {/* Honest APK Packaging Prerequisite Note */}
        {!isApk && (
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-[var(--urfi-border)] flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[var(--urfi-text)]">
                Android APK Packaging Info
              </p>
              <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                Capacitor Android native bridge (`UrfiDeviceBridgePlugin` &amp; `UrfiNotificationListenerService`) ready hai. Jab aap `npx cap sync android` karke Android Studio se APK build karenge, to installed apps kholna, phone system settings, full phonebook search aur OS notification reading bhi phone par live chal jayegi.
              </p>
            </div>
          </div>
        )}

        {/* Quick Contacts Directory */}
        <div className="pt-2 border-t border-[var(--urfi-border-subtle)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-semibold text-[var(--urfi-text)]">
                Personal Quick Contacts ({quickContacts.length})
              </h3>
              <p className="text-[11px] text-[var(--urfi-text-muted)]">
                Voice commands mein naam se number dhoondhne ke liye apne trusted contacts save karein
              </p>
            </div>

            {(isApk || hasWebPicker) && (
              <button
                type="button"
                onClick={() => void handleImportContact()}
                className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-xs font-semibold text-[var(--urfi-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isApk ? 'Sync Phone Contacts' : 'Import from Device'}</span>
              </button>
            )}
          </div>

          <form onSubmit={handleAddContact} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Name (e.g. Ali)"
              className="px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
            />
            <input
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+923001234567"
              className="px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs font-mono text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
            />
            <input
              type="text"
              value={contactAlias}
              onChange={(e) => setContactAlias(e.target.value)}
              placeholder="Relation / Alias (optional)"
              className="px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
            />
            <button
              type="submit"
              disabled={!contactName.trim() || !contactPhone.trim()}
              className="min-h-[38px] px-4 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Contact</span>
            </button>
          </form>

          {quickContacts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto">
              {quickContacts.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--urfi-text)] truncate">
                      {c.name} {c.alias ? `(${c.alias})` : ''}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--urfi-text-muted)] truncate">
                      {c.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteQuickContact(c.id)}
                    className="p-1.5 rounded-lg text-[var(--urfi-text-muted)] hover:text-rose-400 cursor-pointer"
                    aria-label={`Delete contact ${c.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Mobile Assistant Audit Log */}
        {actionLogs.length > 0 && (
          <div className="pt-2 border-t border-[var(--urfi-border-subtle)] space-y-2">
            <h3 className="text-xs font-semibold text-[var(--urfi-text-muted)] uppercase tracking-wider">
              Recent Mobile Action Log
            </h3>
            <div className="space-y-1.5 max-h-44 overflow-y-auto">
              {actionLogs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border-subtle)] text-[11px]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[var(--urfi-text)]">{log.summary}</p>
                    {log.detail && (
                      <p className="text-[10px] font-mono text-[var(--urfi-text-muted)] truncate">
                        {log.detail}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {log.deliveryStatus && (
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                          log.deliveryStatus === 'delivered' || log.deliveryStatus === 'read'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : log.deliveryStatus === 'failed'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-sky-500/15 text-sky-300'
                        }`}
                      >
                        {log.deliveryStatus}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded font-mono ${
                        log.outcome === 'sent' || log.outcome === 'launched'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : log.outcome === 'opened-tap-send'
                          ? 'bg-amber-500/15 text-amber-300'
                          : log.outcome === 'failed'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-white/5 text-[var(--urfi-text-muted)]'
                      }`}
                    >
                      {log.outcome}
                    </span>
                    {log.messageId && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!log.messageId) return;
                          setVerifyingLogId(log.id);
                          const res = await checkWhatsAppDeliveryStatus(log.messageId);
                          setVerifyingLogId(null);
                          if (res.found && res.status !== 'unknown') {
                            onUpdateActionLog?.(log.id, {
                              deliveryStatus: res.status,
                              outcome: res.status === 'failed' ? 'failed' : 'sent',
                              detail: res.errorMessage
                                ? `Meta Error: ${res.errorMessage}`
                                : `wamid: ${log.messageId} (${res.status})`,
                            });
                            setFeedbackMsg(`Delivery receipt check (${log.target}): ${res.status}`);
                          } else {
                            setFeedbackMsg(
                              res.webhookConfigured
                                ? `Receipt (${log.target}): abhi webhook event receive nahi hua.`
                                : `Meta API ne message accept kiya (${log.messageId}); webhook verify token configure karein.`
                            );
                          }
                        }}
                        disabled={verifyingLogId === log.id}
                        className="px-2 py-0.5 rounded bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 text-[10px] font-semibold text-[var(--urfi-accent)] cursor-pointer"
                      >
                        {verifyingLogId === log.id ? '...' : 'Verify'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default PermissionsSettingsSection;
