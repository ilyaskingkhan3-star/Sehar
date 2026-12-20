import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  BellRing,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cloud,
  Contact,
  Eye,
  EyeOff,
  ExternalLink,
  Flashlight,
  MapPin,
  MessageCircle,
  Navigation,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MobileActionLog,
  PendingMobileAction,
  PermissionConsentMap,
  PermissionKey,
  QuickContact,
  UserLanguage,
  WhatsAppDeliveryPreference,
} from '../types';
import {
  KNOWN_MOBILE_APPS,
  NativeNotificationItem,
  WhatsAppCloudStatusResult,
  checkWhatsAppDeliveryStatus,
  executeOpenDeviceSetting,
  executePhoneCall,
  executeWhatsAppSend,
  fetchNativeNotifications,
  getWhatsAppCloudStatus,
  isNativeAndroidApk,
  isWebContactPickerSupported,
  launchAppByQuery,
  openGoogleMapsNavigation,
  pickContactFromDeviceBrowser,
  pickNativeAndroidContact,
  redactSensitiveNotificationText,
  searchNativeAndroidContacts,
  setDeviceFlashlight,
  setDeviceVolume,
} from '../services/androidBridgeService';
import {
  getPermissionDescriptor,
  requestPermissionByKey,
} from '../services/permissionService';
import {
  buildWhatsAppPromptCopy,
  lookupContactsWithAndroidFallback,
  matchQuickContacts,
} from '../services/mobileAssistantService';
import { ttsEngine } from '../services/ttsEngine';

interface MobileActionModalProps {
  action: PendingMobileAction | null;
  contacts: QuickContact[];
  permissionConsents: PermissionConsentMap;
  language?: UserLanguage;
  voice?: string;
  onUpdateAction?: (next: PendingMobileAction) => void;
  onUpdatePermissionConsent: (key: PermissionKey, granted: boolean) => void;
  onSaveQuickContact: (contact: QuickContact) => void;
  onLogAction: (log: MobileActionLog) => void;
  onUpdateActionLog?: (id: string, patch: Partial<MobileActionLog>) => void;
  onActionResultNotice?: (noticeText: string) => void;
  onSummarizeNotifications?: (summaryPrompt: string) => void;
  onClose: () => void;
}

export const MobileActionModal: React.FC<MobileActionModalProps> = ({
  action,
  contacts,
  permissionConsents,
  language: propLanguage = 'roman-ur' as UserLanguage,
  voice = 'Sulafat',
  onUpdateAction,
  onUpdatePermissionConsent,
  onSaveQuickContact,
  onLogAction,
  onUpdateActionLog,
  onActionResultNotice,
  onSummarizeNotifications,
  onClose,
}) => {
  const language: UserLanguage = propLanguage;
  const [recipientName, setRecipientName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [selectedAppId, setSelectedAppId] = useState('whatsapp');
  const [customAppQuery, setCustomAppQuery] = useState('');
  const [flashlightDesired, setFlashlightDesired] = useState(true);
  const [volumeLevel, setVolumeLevel] = useState(70);
  const [mapsDestination, setMapsDestination] = useState('');
  const [mapsMode, setMapsMode] = useState<'search' | 'navigate'>('navigate');
  const [privacyShieldEnabled, setPrivacyShieldEnabled] = useState(true);
  const [revealedNotifKeys, setRevealedNotifKeys] = useState<Record<string, boolean>>({});
  const [saveContactChecked, setSaveContactChecked] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info' | 'warning';
    text: string;
  } | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [nativeMatches, setNativeMatches] = useState<QuickContact[]>([]);
  const [isAutoMatchingContacts, setIsAutoMatchingContacts] = useState(false);
  const [notificationsList, setNotificationsList] = useState<NativeNotificationItem[]>([]);
  const [notifLoaded, setNotifLoaded] = useState(false);
  const [cloudApiConfigured, setCloudApiConfigured] = useState(false);
  const [cloudStatusInfo, setCloudStatusInfo] = useState<WhatsAppCloudStatusResult | null>(null);
  const [cloudChecked, setCloudChecked] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<WhatsAppDeliveryPreference>('auto');
  const [androidPermDenied, setAndroidPermDenied] = useState(false);
  const [lastCloudSend, setLastCloudSend] = useState<{
    logId: string;
    targetLabel: string;
    messageId: string;
    status: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown';
    webhookConfigured: boolean;
    errorMessage?: string;
    verifying: boolean;
    lastCheckedAt?: number;
  } | null>(null);

  const isApk = isNativeAndroidApk();
  const hasWebPicker = isWebContactPickerSupported();

  useEffect(() => {
    if (!action) return;
    setRecipientName(action.recipientName || '');
    setPhoneNumber(action.phoneNumber || '');
    setMessageBody(action.messageBody || '');
    setSelectedAppId(action.targetAppId || 'whatsapp');
    setCustomAppQuery(action.targetAppId === 'custom' ? action.targetAppLabel || '' : '');
    setFlashlightDesired(action.flashlightEnabled ?? true);
    setVolumeLevel(
      typeof action.volumePercent === 'number'
        ? action.volumePercent
        : action.volumeDirection === 'mute'
        ? 0
        : action.volumeDirection === 'up'
        ? 85
        : action.volumeDirection === 'down'
        ? 35
        : 70
    );
    setMapsDestination(action.mapsDestination || '');
    setMapsMode(action.mapsMode || 'navigate');
    setRevealedNotifKeys({});
    setDeliveryMode(action.preferredChannel || 'auto');
    setStatusMessage(null);
    setNativeMatches(action.matchedContacts || []);
    setIsAutoMatchingContacts(false);
    setNotificationsList([]);
    setNotifLoaded(false);
    setSaveContactChecked(!action.phoneNumber);
    setAndroidPermDenied(false);
    setLastCloudSend(null);

    if (action.type === 'whatsapp') {
      setCloudChecked(false);
      void getWhatsAppCloudStatus(true).then((st) => {
        setCloudStatusInfo(st);
        setCloudApiConfigured(Boolean(st.cloudApiConfigured && st.tokenValid !== false));
        setCloudChecked(true);
      });
    }
  }, [action?.id]);

  // Keep fields synchronized when live voice dictation updates the active PendingMobileAction
  useEffect(() => {
    if (!action) return;
    if (action.recipientName !== undefined) setRecipientName(action.recipientName);
    if (action.phoneNumber !== undefined) setPhoneNumber(action.phoneNumber);
    if (action.messageBody !== undefined) setMessageBody(action.messageBody);
    if (action.matchedContacts) setNativeMatches(action.matchedContacts);
  }, [action?.recipientName, action?.phoneNumber, action?.messageBody, action?.workflowStep, action?.matchedContacts]);

  // Automatic debounced contact lookup (Quick Contacts + Android native phonebook)
  useEffect(() => {
    if (!action || (action.type !== 'whatsapp' && action.type !== 'call')) return;
    let cancelled = false;
    const query = recipientName.trim();
    const timer = setTimeout(() => {
      setIsAutoMatchingContacts(true);
      void lookupContactsWithAndroidFallback(query, contacts, permissionConsents.contacts)
        .then((res) => {
          if (cancelled) return;
          setNativeMatches(res.matches);
          if (isApk && permissionConsents.contacts && res.androidPermissionMissing) {
            onUpdatePermissionConsent('contacts', false);
            setAndroidPermDenied(true);
          }
          if (res.exactMatch && !phoneNumber.trim() && query) {
            setPhoneNumber(res.exactMatch.phone);
            setSaveContactChecked(false);
          }
        })
        .finally(() => {
          if (!cancelled) setIsAutoMatchingContacts(false);
        });
    }, 240);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [action?.id, action?.type, recipientName, contacts, permissionConsents.contacts]);

  // Automatic short Cloud API delivery receipt checks after send
  useEffect(() => {
    if (!lastCloudSend?.messageId) return;
    if (lastCloudSend.status === 'read' || lastCloudSend.status === 'failed') return;

    const runCheck = async () => {
      const res = await checkWhatsAppDeliveryStatus(lastCloudSend.messageId);
      setLastCloudSend((prev) => {
        if (!prev || prev.messageId !== lastCloudSend.messageId) return prev;
        return {
          ...prev,
          status: res.status === 'unknown' ? prev.status : res.status,
          webhookConfigured: res.webhookConfigured,
          errorMessage: res.errorMessage,
          verifying: false,
          lastCheckedAt: Date.now(),
        };
      });
      if (res.found && res.status !== 'unknown') {
        onUpdateActionLog?.(lastCloudSend.logId, {
          deliveryStatus: res.status,
          outcome: res.status === 'failed' ? 'failed' : 'sent',
          detail: res.errorMessage
            ? `Meta Error: ${res.errorMessage}`
            : `wamid: ${lastCloudSend.messageId} (${res.status})`,
        });
      }
      if (res.status === 'failed') {
        setStatusMessage({
          type: 'error',
          text: `Meta WhatsApp Webhook ne failure report kiya: ${res.errorMessage || 'Message deliver nahi ho saka.'}`,
        });
      }
    };

    const t1 = setTimeout(() => void runCheck(), 2500);
    const t2 = setTimeout(() => void runCheck(), 6000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [lastCloudSend?.messageId, lastCloudSend?.logId]);

  if (!action) return null;

  const requiredPermKey = action.permissionRequired;
  const isPermGranted = permissionConsents[requiredPermKey];
  const permDescriptor = getPermissionDescriptor(requiredPermKey);

  const localMatched =
    action.type === 'whatsapp' || action.type === 'call'
      ? matchQuickContacts(recipientName || phoneNumber, contacts)
      : [];
  const allSuggestions = [
    ...nativeMatches,
    ...localMatched.filter(
      (lc) => !nativeMatches.some((nm) => nm.phone.replace(/[^\d]/g, '') === lc.phone.replace(/[^\d]/g, ''))
    ),
  ].slice(0, 6);

  const applyPickedContact = (picked: QuickContact) => {
    setRecipientName(picked.name);
    setPhoneNumber(picked.phone);
    setSaveContactChecked(false);
    onSaveQuickContact(picked);

    if (onUpdateAction) {
      const nextStep = messageBody.trim() ? 'awaiting_confirmation' : 'awaiting_message';
      onUpdateAction({
        ...action,
        recipientName: picked.name,
        phoneNumber: picked.phone,
        workflowStep: action.type === 'whatsapp' ? nextStep : action.workflowStep,
      });
    }

    setStatusMessage({
      type: 'success',
      text: `${picked.name} (${picked.phone}) contact select ho gaya.${
        action.type === 'whatsapp' && !messageBody.trim()
          ? ' Ab apna WhatsApp message likhein ya bolein.'
          : ''
      }`,
    });
  };

  const handleGrantPermissionAndLookup = async () => {
    setStatusMessage(null);
    const res = await requestPermissionByKey(requiredPermKey);
    onUpdatePermissionConsent(requiredPermKey, res.granted);
    setAndroidPermDenied(res.status === 'denied');
    if (!res.granted) {
      setStatusMessage({ type: 'error', text: res.message });
      return;
    }
    setStatusMessage({ type: 'success', text: res.message });

    if (requiredPermKey === 'contacts' && isApk) {
      const nativeRes = await searchNativeAndroidContacts(recipientName);
      if (nativeRes.permissionGranted && nativeRes.contacts.length > 0) {
        setNativeMatches(nativeRes.contacts);
        if (!phoneNumber && nativeRes.contacts.length === 1) {
          applyPickedContact(nativeRes.contacts[0]);
        }
      }
    }

    if (action.type === 'read_notifications') {
      await handleLoadNotifications();
    }
  };

  const handleOpenNativeContactsPicker = async () => {
    setStatusMessage(null);
    if (isApk) {
      const picked = await pickNativeAndroidContact();
      if (picked.picked && picked.contact) {
        onUpdatePermissionConsent('contacts', true);
        applyPickedContact(picked.contact);
        return;
      }
      if (picked.cancelled) return;
      if (picked.error) {
        setStatusMessage({ type: 'error', text: picked.error });
        return;
      }
    }

    if (hasWebPicker) {
      const picked = await pickContactFromDeviceBrowser();
      if (picked) {
        onUpdatePermissionConsent('contacts', true);
        applyPickedContact(picked);
        return;
      }
    }

    setStatusMessage({
      type: 'info',
      text: 'Is browser mein native Contact Picker available nahi hai. Android APK mein system Contacts Picker khulta hai, ya aap neeche ek baar number save kar sakti hain.',
    });
  };

  const handleSearchPhonebook = async () => {
    setStatusMessage(null);
    if (isApk) {
      if (!permissionConsents.contacts) {
        const permRes = await requestPermissionByKey('contacts');
        onUpdatePermissionConsent('contacts', permRes.granted);
        setAndroidPermDenied(permRes.status === 'denied');
        if (!permRes.granted) {
          setStatusMessage({ type: 'error', text: permRes.message });
          return;
        }
      }
      const nativeRes = await searchNativeAndroidContacts(recipientName);
      if (!nativeRes.permissionGranted) {
        setStatusMessage({
          type: 'error',
          text: 'Android Contacts permission allow karein ya Android Contacts Picker button use karein.',
        });
        return;
      }
      setNativeMatches(nativeRes.contacts);
      if (nativeRes.contacts.length === 0) {
        setStatusMessage({
          type: 'info',
          text: 'Matching contact nahi mila. Android Contacts Picker button dabakar select karein.',
        });
      }
      return;
    }

    await handleOpenNativeContactsPicker();
  };

  const handleReadBackConfirmation = () => {
    const copy = buildWhatsAppPromptCopy(language);
    const targetLabel = recipientName.trim() || phoneNumber.trim() || 'Contact';
    const textToRead = messageBody.trim()
      ? copy.askConfirmation(targetLabel, messageBody.trim())
      : copy.askMessage(targetLabel);
    ttsEngine.unlockAudio();
    void ttsEngine.speak(textToRead, {
      language,
      voice,
    });
  };

  const handleLoadNotifications = async () => {
    setIsExecuting(true);
    setStatusMessage(null);
    const res = await fetchNativeNotifications();
    setIsExecuting(false);
    setNotifLoaded(true);
    if (!res.ok) {
      setStatusMessage({
        type: 'error',
        text: res.error || 'Notifications read nahi ho sakin.',
      });
      return;
    }
    setNotificationsList(res.notifications);
    if (res.notifications.length === 0) {
      setStatusMessage({
        type: 'info',
        text: 'Abhi koi nayi unread notification mojood nahi hai.',
      });
    }
  };

  const handleVerifyDeliveryNow = async () => {
    if (!lastCloudSend?.messageId) return;
    setLastCloudSend((prev) => (prev ? { ...prev, verifying: true } : prev));
    const res = await checkWhatsAppDeliveryStatus(lastCloudSend.messageId);
    setLastCloudSend((prev) =>
      prev
        ? {
            ...prev,
            status: res.status === 'unknown' ? prev.status : res.status,
            webhookConfigured: res.webhookConfigured,
            errorMessage: res.errorMessage,
            verifying: false,
            lastCheckedAt: Date.now(),
          }
        : null
    );
    if (res.found && res.status !== 'unknown') {
      onUpdateActionLog?.(lastCloudSend.logId, {
        deliveryStatus: res.status,
        outcome: res.status === 'failed' ? 'failed' : 'sent',
        detail: res.errorMessage
          ? `Meta Error: ${res.errorMessage}`
          : `wamid: ${lastCloudSend.messageId} (${res.status})`,
      });
      if (res.status === 'failed') {
        setStatusMessage({
          type: 'error',
          text: `Delivery fail ho gayi: ${res.errorMessage || 'Meta webhook failure.'}`,
        });
      }
    }
  };

  const handleConfirmExecute = async () => {
    setStatusMessage(null);
    setIsExecuting(true);
    const copy = buildWhatsAppPromptCopy(language);

    try {
      if (action.type === 'whatsapp') {
        if (!phoneNumber.trim()) {
          setStatusMessage({
            type: 'error',
            text: 'WhatsApp message bhejne ke liye contact select karein ya phone number darj karein.',
          });
          setIsExecuting(false);
          return;
        }
        if (!messageBody.trim()) {
          setStatusMessage({
            type: 'error',
            text: 'Barah-e-karam pehle WhatsApp message likhein ya bolein.',
          });
          setIsExecuting(false);
          return;
        }

        if (saveContactChecked && recipientName.trim() && phoneNumber.trim()) {
          onSaveQuickContact({
            id: `qc-${Date.now()}`,
            name: recipientName.trim(),
            phone: phoneNumber.trim(),
            whatsappEnabled: true,
            source: 'manual',
            updatedAt: Date.now(),
          });
        }

        const effectiveMode: WhatsAppDeliveryPreference =
          deliveryMode === 'cloud-api'
            ? 'cloud-api'
            : deliveryMode === 'whatsapp-app'
            ? 'whatsapp-app'
            : cloudApiConfigured
            ? 'auto'
            : 'whatsapp-app';

        const result = await executeWhatsAppSend({
          phoneNumber: phoneNumber.trim(),
          message: messageBody.trim(),
          mode: effectiveMode,
        });

        const targetLabel = recipientName.trim() || phoneNumber.trim();
        const logId = `log-${Date.now()}`;
        onLogAction({
          id: logId,
          type: 'whatsapp',
          target: targetLabel,
          summary: `WhatsApp to ${targetLabel}: "${messageBody.trim().slice(0, 60)}"`,
          outcome: !result.ok
            ? 'failed'
            : result.deliveryMode === 'cloud-api-sent'
            ? 'sent'
            : 'opened-tap-send',
          channel: result.channel,
          messageId: result.messageId,
          deliveryStatus: !result.ok
            ? 'failed'
            : result.deliveryMode === 'cloud-api-sent'
            ? 'accepted'
            : 'manual-pending',
          detail: result.messageId
            ? `wamid: ${result.messageId}`
            : result.fallbackUsed
            ? `Cloud API fallback (${result.fallbackReason || 'invalid config'})`
            : result.error,
          timestamp: Date.now(),
        });

        if (!result.ok) {
          const failMsg = result.error || 'WhatsApp action fail ho gaya.';
          setStatusMessage({ type: 'error', text: failMsg });
          onActionResultNotice?.(copy.sendFailed(failMsg));
          setIsExecuting(false);
          return;
        }

        if (result.deliveryMode === 'cloud-api-sent') {
          const sentMsg = copy.sentCloudApi(targetLabel, result.messageId);
          setLastCloudSend({
            logId,
            targetLabel,
            messageId: result.messageId || '',
            status: 'accepted',
            webhookConfigured: Boolean(result.webhookConfigured ?? cloudStatusInfo?.webhookConfigured),
            verifying: false,
            lastCheckedAt: Date.now(),
          });
          setStatusMessage({ type: 'success', text: sentMsg });
          onActionResultNotice?.(sentMsg);
        } else {
          const openedMsg = result.fallbackUsed
            ? `${copy.openedStandardWhatsApp(targetLabel)} (Cloud API invalid/unavailable hone par standard WhatsApp fallback use hua.)`
            : copy.openedStandardWhatsApp(targetLabel);
          setStatusMessage({ type: 'warning', text: openedMsg });
          onActionResultNotice?.(openedMsg);
        }
      } else if (action.type === 'call') {
        if (!phoneNumber.trim()) {
          setStatusMessage({
            type: 'error',
            text: 'Call milane ke liye contact select karein ya phone number darj karein.',
          });
          setIsExecuting(false);
          return;
        }
        if (saveContactChecked && recipientName.trim() && phoneNumber.trim()) {
          onSaveQuickContact({
            id: `qc-${Date.now()}`,
            name: recipientName.trim(),
            phone: phoneNumber.trim(),
            whatsappEnabled: true,
            source: 'manual',
            updatedAt: Date.now(),
          });
        }
        const result = await executePhoneCall({ phoneNumber: phoneNumber.trim() });
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'call',
          target: recipientName.trim() || phoneNumber.trim(),
          summary: `Dial ${recipientName.trim() || phoneNumber.trim()} (${phoneNumber.trim()})`,
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({ type: 'error', text: result.error || 'Call dialer open nahi ho saka.' });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({
          type: 'success',
          text: 'Phone dialer open kar diya gaya hai.',
        });
      } else if (action.type === 'open_app') {
        const knownApp =
          selectedAppId !== 'custom'
            ? KNOWN_MOBILE_APPS.find((a) => a.id === selectedAppId)
            : undefined;
        const queryLabel = customAppQuery.trim() || knownApp?.label || action.targetAppLabel || '';
        const preferredPkg = customAppQuery.trim()
          ? undefined
          : knownApp?.androidPackage || action.targetPackageName;
        const result = await launchAppByQuery(queryLabel, preferredPkg);
        const displayLabel = result.launchedLabel || queryLabel || 'App';
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'open_app',
          target: displayLabel,
          summary: `Open ${displayLabel}`,
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({ type: 'error', text: result.error || 'App open nahi ho saki.' });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({
          type: 'success',
          text: `${displayLabel} open kar di gayi hai.`,
        });
      } else if (action.type === 'flashlight') {
        const result = await setDeviceFlashlight(flashlightDesired);
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'flashlight',
          target: flashlightDesired ? 'Flashlight ON' : 'Flashlight OFF',
          summary: `Turn flashlight ${flashlightDesired ? 'ON' : 'OFF'}`,
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({
            type: 'error',
            text: result.error || 'Flashlight control fail ho gaya.',
          });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({
          type: 'success',
          text: `Flashlight ${result.enabled ? 'ON' : 'OFF'} kar di gayi hai.`,
        });
      } else if (action.type === 'volume') {
        const stream = action.volumeStream || 'media';
        const result = await setDeviceVolume({
          stream,
          levelPercent: volumeLevel,
          direction: action.volumeDirection,
        });
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'volume',
          target: `${stream.toUpperCase()} Volume`,
          summary: `Set ${stream} volume to ${volumeLevel}%`,
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({ type: 'error', text: result.error || 'Volume change nahi ho saka.' });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({
          type: 'success',
          text: `Device ${stream} volume ${result.percent ?? volumeLevel}% par set ho gaya.`,
        });
      } else if (action.type === 'maps_navigation') {
        const result = await openGoogleMapsNavigation({
          destination: mapsDestination,
          mode: mapsMode,
        });
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'maps_navigation',
          target: mapsDestination.trim() || 'Google Maps',
          summary: mapsDestination.trim()
            ? `Maps ${mapsMode}: ${mapsDestination.trim()}`
            : 'Open Google Maps',
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({ type: 'error', text: result.error || 'Google Maps open nahi ho saka.' });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({
          type: 'success',
          text: mapsDestination.trim()
            ? `"${mapsDestination.trim()}" ke liye Google Maps launch ho gaya.`
            : 'Google Maps open ho gaya hai.',
        });
      } else if (action.type === 'device_setting') {
        const result = await executeOpenDeviceSetting(action.settingKey || 'general');
        onLogAction({
          id: `log-${Date.now()}`,
          type: 'device_setting',
          target: action.settingKey || 'general',
          summary: `Open device settings (${action.settingKey || 'general'})`,
          outcome: result.ok ? 'launched' : 'failed',
          channel: result.channel,
          detail: result.error,
          timestamp: Date.now(),
        });
        if (!result.ok) {
          setStatusMessage({ type: 'error', text: result.error || 'Setting open nahi ho saki.' });
          setIsExecuting(false);
          return;
        }
        setStatusMessage({ type: 'success', text: 'System settings screen open ho gayi.' });
      }
    } finally {
      setIsExecuting(false);
    }
  };

  const handleCancel = () => {
    onLogAction({
      id: `log-${Date.now()}`,
      type: action.type,
      target:
        recipientName ||
        action.targetAppLabel ||
        action.mapsDestination ||
        action.settingKey ||
        'Assistant Action',
      summary: `Cancelled: ${action.originalQuery}`,
      outcome: 'cancelled',
      channel: 'in-app',
      timestamp: Date.now(),
    });
    onClose();
  };

  const titleMap: Record<PendingMobileAction['type'], string> = {
    whatsapp: 'WhatsApp Assistant',
    call: 'Phone Call Confirmation',
    open_app: 'Open Application',
    device_setting: 'Device Settings Shortcut',
    read_notifications: 'Read Device Notifications',
    flashlight: 'Flashlight Hardware Control',
    volume: 'Device Volume Control',
    maps_navigation: 'Google Maps & Navigation',
  };

  const HeaderIcon =
    action.type === 'whatsapp'
      ? MessageCircle
      : action.type === 'call'
      ? PhoneCall
      : action.type === 'open_app'
      ? AppWindow
      : action.type === 'read_notifications'
      ? BellRing
      : action.type === 'flashlight'
      ? Flashlight
      : action.type === 'volume'
      ? Volume2
      : action.type === 'maps_navigation'
      ? Navigation
      : Settings2;

  const currentStep = !phoneNumber.trim()
    ? '1. Contact Select Karein'
    : !messageBody.trim()
    ? '2. Message Likhein / Bolein'
    : '3. Review & Confirm';

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[action.type]}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl urfi-glass-card border border-[var(--urfi-border)] p-5 space-y-4 max-h-[92dvh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 flex items-center justify-center text-[var(--urfi-accent)] shrink-0">
              <HeaderIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--urfi-text)]">
                {titleMap[action.type]}
              </h3>
              <p className="text-xs text-[var(--urfi-text-muted)]">
                {action.type === 'whatsapp'
                  ? currentStep
                  : `${isApk ? 'Android Native APK Bridge' : 'Web Deep Link & Android Ready'} · Explicit Confirmation`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] hover:bg-white/5 cursor-pointer"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Permission Gate Notice if not yet consented */}
        {!isPermGranted && (
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/35 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[var(--urfi-accent)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[var(--urfi-text)]">
                  Permission Needed: {permDescriptor.title}
                </p>
                <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                  {permDescriptor.rationale}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleGrantPermissionAndLookup}
                className="flex-1 min-h-[42px] px-4 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] text-xs font-semibold cursor-pointer"
              >
                Allow {permDescriptor.shortLabel} Permission
              </button>
              {androidPermDenied && isApk && (
                <button
                  type="button"
                  onClick={() => void executeOpenDeviceSetting('app_info')}
                  className="min-h-[42px] px-3 rounded-xl bg-white/10 border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
                >
                  Open App Settings
                </button>
              )}
            </div>
          </div>
        )}

        {/* WhatsApp or Call Fields */}
        {(action.type === 'whatsapp' || action.type === 'call') && (
          <div className="space-y-3">
            {/* Contact Picker & Directory Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[var(--urfi-text-muted)]">
                  Recipient &amp; Auto Contact Lookup
                </span>
                {isAutoMatchingContacts && (
                  <span className="text-[10px] text-[var(--urfi-accent)] inline-flex items-center gap-1">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Auto-matching...
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleOpenNativeContactsPicker()}
                  className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent-soft)] hover:bg-[var(--urfi-accent)]/20 border border-[var(--urfi-accent)]/40 text-[11px] font-semibold text-[var(--urfi-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Contact className="w-3.5 h-3.5" />
                  <span>{isApk ? 'Android Contacts Picker' : 'Pick Contact'}</span>
                </button>
                {isApk && (
                  <button
                    type="button"
                    onClick={() => void handleSearchPhonebook()}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-[var(--urfi-border)] text-[11px] font-medium text-[var(--urfi-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Search Phonebook</span>
                  </button>
                )}
              </div>
            </div>

            {allSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {allSuggestions.map((c) => {
                  const selected =
                    phoneNumber.replace(/[^\d]/g, '') === c.phone.replace(/[^\d]/g, '') &&
                    Boolean(phoneNumber.trim());
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => applyPickedContact(c)}
                      className={`px-3 py-1.5 rounded-xl border text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                        selected
                          ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)] font-semibold'
                          : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                      }`}
                    >
                      <span>{c.name}</span>
                      <span className="text-[10px] opacity-75 font-mono">{c.phone}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--urfi-text-muted)] mb-1">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRecipientName(val);
                    onUpdateAction?.({ ...action, recipientName: val });
                  }}
                  placeholder="Maslan: Ali, Ammi..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--urfi-text-muted)] mb-1">
                  Phone Number (Auto-filled from Contact)
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPhoneNumber(val);
                    onUpdateAction?.({ ...action, phoneNumber: val });
                  }}
                  placeholder="+923001234567"
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm font-mono text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
            </div>

            {action.type === 'whatsapp' && (
              <>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-[11px] font-medium text-[var(--urfi-text-muted)]">
                      WhatsApp Message (Review &amp; Confirm before sending)
                    </label>
                    <button
                      type="button"
                      onClick={handleReadBackConfirmation}
                      className="text-[11px] font-medium text-[var(--urfi-accent)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Read Aloud</span>
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={messageBody}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMessageBody(val);
                      onUpdateAction?.({
                        ...action,
                        messageBody: val,
                        workflowStep: val.trim() ? 'awaiting_confirmation' : 'awaiting_message',
                      });
                    }}
                    placeholder="Apna WhatsApp message yahan likhein ya Live Voice mein bolein..."
                    className="w-full p-3 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)] resize-y"
                  />
                </div>

                {/* Delivery Integration Selector & Live Cloud API Verification */}
                <div className="p-3 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--urfi-text)]">
                      <Cloud className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                      <span>WhatsApp Integration Mode</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                        cloudStatusInfo?.cloudApiConfigured && cloudStatusInfo?.tokenValid === false
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                          : cloudApiConfigured
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                      }`}
                    >
                      {!cloudChecked
                        ? 'Verifying Cloud API...'
                        : cloudStatusInfo?.cloudApiConfigured && cloudStatusInfo?.tokenValid === false
                        ? 'Cloud Token Invalid'
                        : cloudApiConfigured
                        ? 'Cloud API Verified'
                        : 'Standard WhatsApp Intent'}
                    </span>
                  </div>

                  {cloudStatusInfo?.cloudApiConfigured && cloudStatusInfo?.tokenValid && (
                    <div className="text-[11px] text-emerald-300/90 flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                      <span>
                        Business: {cloudStatusInfo.verifiedName || 'Verified'}{' '}
                        {cloudStatusInfo.displayPhoneNumber ? `(${cloudStatusInfo.displayPhoneNumber})` : ''}
                      </span>
                      <span className="text-[10px] font-mono">
                        {cloudStatusInfo.webhookConfigured ? 'Webhook Active' : 'Accept Receipt Only'}
                      </span>
                    </div>
                  )}

                  {cloudStatusInfo &&
                    cloudStatusInfo.diagnosticCode !== 'valid' &&
                    cloudStatusInfo.diagnosticCode !== 'missing' &&
                    cloudStatusInfo.verificationError && (
                      <p className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl p-2.5 leading-relaxed">
                        Cloud API diagnostic ({cloudStatusInfo.diagnosticCode}):{' '}
                        {cloudStatusInfo.verificationError} Standard WhatsApp intent fallback active hai.
                      </p>
                    )}

                  {cloudApiConfigured ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('cloud-api')}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                          deliveryMode !== 'whatsapp-app'
                            ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                            : 'bg-white/[0.02] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                        }`}
                      >
                        <div className="font-semibold">Auto Send (Cloud API)</div>
                        <div className="text-[10px] opacity-80">Direct Meta Graph API</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('whatsapp-app')}
                        className={`px-2.5 py-2 rounded-xl border text-[11px] font-medium text-left cursor-pointer ${
                          deliveryMode === 'whatsapp-app'
                            ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                            : 'bg-white/[0.02] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                        }`}
                      >
                        <div className="font-semibold">Open WhatsApp App</div>
                        <div className="text-[10px] opacity-80">Tap Send inside app</div>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
                      {isApk
                        ? 'Standard WhatsApp Android Intent active hai: Confirm karne par WhatsApp chat message ke sath khul jayegi aur aapko WhatsApp mein khud Send tap karna hoga. Automatic background sending ke liye Secrets mein WHATSAPP_CLOUD_ACCESS_TOKEN aur WHATSAPP_PHONE_NUMBER_ID add karein.'
                        : 'Standard WhatsApp link (wa.me) active hai: Confirm karne par WhatsApp window khulegi jahan aapko khud Send tap karna hoga. Automatic sending ke liye Secrets mein WhatsApp Business Cloud API credentials add karein.'}
                    </p>
                  )}

                  {/* Post-Send Cloud API Delivery Verification Card */}
                  {lastCloudSend && (
                    <div className="p-2.5 rounded-xl bg-black/30 border border-[var(--urfi-accent)]/35 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--urfi-text)] inline-flex items-center gap-1.5">
                          {lastCloudSend.status === 'delivered' || lastCloudSend.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                          ) : lastCloudSend.status === 'failed' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                          ) : (
                            <Clock className="w-3.5 h-3.5 text-emerald-300" />
                          )}
                          <span>Cloud Delivery Verification</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                            lastCloudSend.status === 'failed'
                              ? 'bg-rose-500/20 text-rose-300'
                              : lastCloudSend.status === 'delivered' || lastCloudSend.status === 'read'
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-sky-500/20 text-sky-200'
                          }`}
                        >
                          {lastCloudSend.status}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono text-[var(--urfi-text-muted)] break-all">
                        Receipt ID: {lastCloudSend.messageId}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[var(--urfi-text-muted)]">
                          {lastCloudSend.webhookConfigured
                            ? 'Live webhook active (sent/delivered/read updates)'
                            : 'Meta API ne accept kiya; real-time delivered status ke liye WHATSAPP_WEBHOOK_VERIFY_TOKEN set karein.'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleVerifyDeliveryNow()}
                          disabled={lastCloudSend.verifying}
                          className="px-2.5 py-1 rounded-lg bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-[10px] font-semibold text-[var(--urfi-accent)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${lastCloudSend.verifying ? 'animate-spin' : ''}`} />
                          <span>Verify Now</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {phoneNumber.trim() && recipientName.trim() && (
              <label className="flex items-center gap-2 text-xs text-[var(--urfi-text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveContactChecked}
                  onChange={(e) => setSaveContactChecked(e.target.checked)}
                  className="w-4 h-4 accent-[var(--urfi-accent)]"
                />
                <UserPlus className="w-3.5 h-3.5 text-[var(--urfi-accent)]" />
                <span>Save "{recipientName.trim()}" to URFI Quick Contacts for instant voice access</span>
              </label>
            )}
          </div>
        )}

        {/* Open Installed App */}
        {action.type === 'open_app' && (
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--urfi-text-muted)] mb-1">
                Search Installed Android App by Name
              </label>
              <input
                type="text"
                value={customAppQuery}
                onChange={(e) => {
                  setCustomAppQuery(e.target.value);
                  if (e.target.value.trim()) setSelectedAppId('custom');
                }}
                placeholder="e.g. Spotify, JazzCash, YouTube, Calculator..."
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {KNOWN_MOBILE_APPS.map((app) => {
                const active = selectedAppId === app.id && !customAppQuery.trim();
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedAppId(app.id);
                      setCustomAppQuery('');
                    }}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium text-left flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)] font-semibold'
                        : 'bg-[var(--urfi-surface)] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                    }`}
                  >
                    <span className="truncate">{app.label}</span>
                    {!isApk && app.requiresNativeApk && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-amber-300">
                        APK
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Flashlight Hardware Control */}
        {action.type === 'flashlight' && (
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--urfi-text)]">Torch / Flashlight State</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFlashlightDesired(true)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    flashlightDesired
                      ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)]'
                      : 'bg-white/5 border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                  }`}
                >
                  Turn ON
                </button>
                <button
                  type="button"
                  onClick={() => setFlashlightDesired(false)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                    !flashlightDesired
                      ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] border-[var(--urfi-accent)]'
                      : 'bg-white/5 border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                  }`}
                >
                  Turn OFF
                </button>
              </div>
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {isApk
                ? 'Android CameraManager.setTorchMode API se real device LED torch control hogi.'
                : 'Note: Browser security ki wajah se hardware flashlight sirf Android APK build mein control ho sakti hai.'}
            </p>
          </div>
        )}

        {/* Device Volume Control */}
        {action.type === 'volume' && (
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--urfi-text)] capitalize">
                {action.volumeStream || 'media'} Volume
              </span>
              <span className="font-mono text-[var(--urfi-accent)] font-semibold">
                {volumeLevel === 0 ? 'Muted (0%)' : `${volumeLevel}%`}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <VolumeX className="w-4 h-4 text-[var(--urfi-text-muted)] shrink-0" />
              <input
                type="range"
                min={0}
                max={100}
                value={volumeLevel}
                onChange={(e) => setVolumeLevel(Number(e.target.value))}
                className="flex-1 accent-[var(--urfi-accent)] cursor-pointer"
                aria-label="Target device volume percentage"
              />
              <Volume2 className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
            </div>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {isApk
                ? 'Android AudioManager se permitted streams adjust honge (DND restriction par Android confirmation maang sakta hai).'
                : 'Note: Browser sandbox OS volume change nahi kar sakta; native Android APK mein AudioManager kaam karta hai.'}
            </p>
          </div>
        )}

        {/* Google Maps & Navigation */}
        {action.type === 'maps_navigation' && (
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-[var(--urfi-text-muted)] mb-1">
                Destination / Place Search
              </label>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[var(--urfi-accent)] shrink-0" />
                <input
                  type="text"
                  value={mapsDestination}
                  onChange={(e) => setMapsDestination(e.target.value)}
                  placeholder="e.g. Lahore Airport, Faisal Mosque..."
                  className="w-full px-3 py-2 rounded-xl bg-[var(--urfi-input)] border border-[var(--urfi-border)] text-sm text-[var(--urfi-text)] outline-none focus:border-[var(--urfi-accent)]"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMapsMode('navigate')}
                className={`flex-1 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  mapsMode === 'navigate'
                    ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                    : 'bg-white/[0.02] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                }`}
              >
                Turn-by-Turn Navigation
              </button>
              <button
                type="button"
                onClick={() => setMapsMode('search')}
                className={`flex-1 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                  mapsMode === 'search'
                    ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)] text-[var(--urfi-text)]'
                    : 'bg-white/[0.02] border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                }`}
              >
                Search Location
              </button>
            </div>
          </div>
        )}

        {/* Device Settings */}
        {action.type === 'device_setting' && (
          <div className="p-3.5 rounded-2xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-1.5">
            <p className="text-xs font-semibold text-[var(--urfi-text)]">
              Target System Setting: <span className="text-[var(--urfi-accent)] uppercase">{action.settingKey}</span>
            </p>
            <p className="text-[11px] text-[var(--urfi-text-muted)] leading-relaxed">
              {isApk
                ? 'Confirm karne par Android ki matlooba system settings screen khul jayegi.'
                : 'Note: Browser security ki wajah se system Wi-Fi/Bluetooth settings sirf packaged Android APK mein directly khul sakti hain.'}
            </p>
          </div>
        )}

        {/* Read Notifications with Privacy Redaction */}
        {action.type === 'read_notifications' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--urfi-text-muted)] flex-1 min-w-[180px]">
                {isApk
                  ? 'Sirf Notification Access enable hone par recent notifications read hoti hain.'
                  : 'Web mode mein OS notifications access nahi hotin; Android APK mein Notification Listener chalta hai.'}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrivacyShieldEnabled((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    privacyShieldEnabled
                      ? 'bg-[var(--urfi-accent-soft)] border-[var(--urfi-accent)]/50 text-[var(--urfi-accent)]'
                      : 'bg-white/5 border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
                  }`}
                  title="OTP, PIN aur banking notifications hide/mask karein"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>{privacyShieldEnabled ? 'Privacy Shield ON' : 'Shield OFF'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadNotifications}
                  disabled={isExecuting || !isPermGranted}
                  className="px-3 py-1.5 rounded-xl bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] text-xs font-semibold disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {isExecuting ? 'Reading...' : notifLoaded ? 'Refresh' : 'Read Now'}
                </button>
              </div>
            </div>

            {notificationsList.length > 0 && (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {notificationsList.map((n, i) => {
                  const key = `${n.packageName}-${n.timestamp}-${i}`;
                  const { maskedText, isSensitive } = redactSensitiveNotificationText(
                    n.text || '',
                    n.packageName
                  );
                  const isRevealed = Boolean(revealedNotifKeys[key]);
                  const showMasked = privacyShieldEnabled && isSensitive && !isRevealed;

                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--urfi-accent)] flex items-center gap-1.5">
                          <span>{n.appName}</span>
                          {isSensitive && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              Private
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-2">
                          {isSensitive && privacyShieldEnabled && (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedNotifKeys((prev) => ({ ...prev, [key]: !prev[key] }))
                              }
                              className="text-[10px] text-[var(--urfi-accent)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isRevealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              <span>{isRevealed ? 'Hide' : 'Reveal'}</span>
                            </button>
                          )}
                          <span className="font-mono text-[var(--urfi-text-muted)]">
                            {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      {n.title && <p className="text-xs font-medium text-[var(--urfi-text)]">{n.title}</p>}
                      {n.text && (
                        <p className="text-xs text-[var(--urfi-text-muted)]">
                          {showMasked ? maskedText : n.text}
                        </p>
                      )}
                    </div>
                  );
                })}
                {onSummarizeNotifications && (
                  <button
                    type="button"
                    onClick={() => {
                      const digest = notificationsList
                        .slice(0, 8)
                        .map((n, i) => {
                          const key = `${n.packageName}-${n.timestamp}-${i}`;
                          const { maskedText, isSensitive } = redactSensitiveNotificationText(
                            n.text || '',
                            n.packageName
                          );
                          const safeText =
                            privacyShieldEnabled && isSensitive && !revealedNotifKeys[key]
                              ? maskedText
                              : n.text;
                          return `- [${n.appName}] ${n.title}: ${safeText}`;
                        })
                        .join('\n');
                      onSummarizeNotifications(
                        `Mere liye in Android notifications ka mukhtasar aur saaf Urdu khulasa bata dein (private details redacted):\n${digest}`
                      );
                      onClose();
                    }}
                    className="w-full min-h-[42px] px-4 rounded-xl bg-[var(--urfi-accent-soft)] border border-[var(--urfi-accent)]/40 text-xs font-semibold text-[var(--urfi-accent)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Summarize Safely with URFI AI</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Honest Status / Failure Banner */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : statusMessage.type === 'warning'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                : statusMessage.type === 'error'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-white/5 border-[var(--urfi-border)] text-[var(--urfi-text-muted)]'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{statusMessage.text}</span>
          </div>
        )}

        {/* Footer Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--urfi-border-subtle)]">
          <button
            type="button"
            onClick={lastCloudSend ? onClose : handleCancel}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--urfi-surface)] border border-[var(--urfi-border)] text-xs font-medium text-[var(--urfi-text)] cursor-pointer"
          >
            {lastCloudSend ? 'Done' : 'Cancel'}
          </button>

          {action.type !== 'read_notifications' && (
            <button
              type="button"
              onClick={handleConfirmExecute}
              disabled={isExecuting || (!isPermGranted && action.type !== 'whatsapp')}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              {action.type === 'whatsapp' && cloudApiConfigured && deliveryMode !== 'whatsapp-app' ? (
                <Send className="w-3.5 h-3.5" />
              ) : (
                <ExternalLink className="w-3.5 h-3.5" />
              )}
              <span>
                {isExecuting
                  ? 'Processing...'
                  : action.type === 'whatsapp'
                  ? cloudApiConfigured && deliveryMode !== 'whatsapp-app'
                    ? 'Confirm & Send via Cloud API'
                    : 'Confirm & Open WhatsApp'
                  : action.type === 'call'
                  ? 'Confirm & Dial'
                  : action.type === 'open_app'
                  ? 'Confirm & Open App'
                  : action.type === 'flashlight'
                  ? flashlightDesired
                    ? 'Turn Flashlight ON'
                    : 'Turn Flashlight OFF'
                  : action.type === 'volume'
                  ? `Apply ${volumeLevel}% Volume`
                  : action.type === 'maps_navigation'
                  ? mapsMode === 'navigate' && mapsDestination.trim()
                    ? 'Start Navigation'
                    : 'Open Google Maps'
                  : 'Open Setting'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default MobileActionModal;

