import { Capacitor, registerPlugin } from '@capacitor/core';
import { InstalledMobileApp, QuickContact } from '../types';

export interface NativeNotificationItem {
  packageName: string;
  appName: string;
  title: string;
  text: string;
  timestamp: number;
}

interface UrfiDeviceBridgePlugin {
  openWhatsApp(options: { phoneNumber?: string; text?: string }): Promise<{
    launched: boolean;
    packageUsed?: string;
    detail?: string;
  }>;
  dialPhone(options: { phoneNumber: string }): Promise<{ launched: boolean; detail?: string }>;
  getInstalledApps(): Promise<{
    apps: Array<{ packageName: string; label: string }>;
    detail?: string;
  }>;
  launchApp(options: {
    appId?: string;
    packageName?: string;
    alternatePackages?: string[];
    appLabel?: string;
    query?: string;
  }): Promise<{
    launched: boolean;
    appLabel?: string;
    packageName?: string;
    method?: string;
    errorCode?: string;
    detail?: string;
  }>;
  getFlashlightStatus(): Promise<{ supported: boolean; enabled: boolean; detail?: string }>;
  setFlashlight(options: { enabled: boolean }): Promise<{
    supported: boolean;
    enabled: boolean;
    detail?: string;
  }>;
  getVolumeStatus(options: { stream?: string }): Promise<{
    supported: boolean;
    stream?: string;
    percent?: number;
    current?: number;
    max?: number;
    detail?: string;
  }>;
  setDeviceVolume(options: {
    stream?: string;
    levelPercent?: number;
    direction?: 'up' | 'down' | 'mute';
  }): Promise<{
    ok: boolean;
    percent?: number;
    current?: number;
    max?: number;
    detail?: string;
  }>;
  setNativeAlarm(options: { hour: number; minute: number; label?: string }): Promise<{
    launched: boolean;
    detail?: string;
  }>;
  openMapsNavigation(options: { destination?: string; mode?: 'search' | 'navigate' }): Promise<{
    launched: boolean;
    detail?: string;
  }>;
  openSystemSettings(options: { settingKey: string }): Promise<{ launched: boolean; detail?: string }>;
  checkContactsPermission(): Promise<{ granted: boolean; state: string }>;
  requestContactsPermission(): Promise<{ granted: boolean; state: string }>;
  pickContact(): Promise<{
    picked: boolean;
    cancelled?: boolean;
    name?: string;
    phone?: string;
    error?: string;
  }>;
  searchContacts(options: { query?: string }): Promise<{
    permissionGranted: boolean;
    contacts: Array<{ name: string; phone: string }>;
  }>;
  getNotificationAccessStatus(): Promise<{ enabled: boolean }>;
  getActiveNotifications(): Promise<{
    enabled: boolean;
    notifications: NativeNotificationItem[];
  }>;
  checkMicrophonePermission(): Promise<{ granted: boolean; state: string }>;
  requestMicrophonePermission(): Promise<{ granted: boolean; state: string }>;
  checkCameraPermission(): Promise<{ granted: boolean; state: string }>;
  requestCameraPermission(): Promise<{ granted: boolean; state: string }>;
  getAudioRouteStatus(): Promise<{
    supported: boolean;
    route: 'speaker' | 'bluetooth' | 'wired';
    mediaVolumePercent: number;
    isMuted: boolean;
    detail?: string;
  }>;
  prepareVoiceAudioSession(): Promise<{
    focusGranted: boolean;
    route: 'speaker' | 'bluetooth' | 'wired';
    mediaVolumePercent: number;
    isMuted: boolean;
    detail?: string;
  }>;
  releaseVoiceAudioSession(): Promise<{ released: boolean; detail?: string }>;
}

const UrfiDeviceBridge = registerPlugin<UrfiDeviceBridgePlugin>('UrfiDeviceBridge');

export interface KnownMobileApp {
  id: string;
  label: string;
  aliases: string[];
  androidPackage: string;
  alternatePackages?: string[];
  webFallbackUrl?: string;
  requiresNativeApk?: boolean;
}

export const KNOWN_MOBILE_APPS: KnownMobileApp[] = [
  {
    id: 'whatsapp_business',
    label: 'WhatsApp Business',
    aliases: ['whatsapp business', 'wa business', 'واٹس ایپ بزنس'],
    androidPackage: 'com.whatsapp.w4b',
    alternatePackages: ['com.whatsapp'],
    webFallbackUrl: 'https://web.whatsapp.com',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    aliases: ['whatsapp', 'wa', 'watsapp', 'whatsap', 'واٹس ایپ', 'واٹسیپ'],
    androidPackage: 'com.whatsapp',
    alternatePackages: ['com.whatsapp.w4b'],
    webFallbackUrl: 'https://web.whatsapp.com',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    aliases: ['youtube', 'yt', 'you tube', 'یوٹیوب', 'یو ٹیوب'],
    androidPackage: 'com.google.android.youtube',
    webFallbackUrl: 'https://www.youtube.com',
  },
  {
    id: 'maps',
    label: 'Google Maps',
    aliases: ['google maps', 'google map', 'maps', 'map', 'navigation', 'گوگل میپس', 'گوگل میپ', 'میپس', 'نقشہ'],
    androidPackage: 'com.google.android.apps.maps',
    webFallbackUrl: 'https://maps.google.com',
  },
  {
    id: 'camera',
    label: 'Camera',
    aliases: ['camera', 'cam', 'selfie camera', 'کیمرہ', 'کیمرا'],
    androidPackage: 'com.google.android.GoogleCamera',
    alternatePackages: [
      'com.sec.android.app.camera',
      'com.android.camera',
      'com.android.camera2',
      'com.oplus.camera',
      'com.oppo.camera',
      'com.oneplus.camera',
      'com.vivo.camera',
    ],
    requiresNativeApk: true,
  },
  {
    id: 'chrome',
    label: 'Chrome',
    aliases: ['google chrome', 'chrome', 'browser', 'کروم', 'براؤزر'],
    androidPackage: 'com.android.chrome',
    webFallbackUrl: 'https://www.google.com',
  },
  {
    id: 'gmail',
    label: 'Gmail',
    aliases: ['gmail', 'email', 'mail', 'جی میل', 'ای میل'],
    androidPackage: 'com.google.android.gm',
    webFallbackUrl: 'https://mail.google.com',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    aliases: ['instagram', 'insta', 'ig', 'انسٹاگرام', 'انسٹا'],
    androidPackage: 'com.instagram.android',
    webFallbackUrl: 'https://www.instagram.com',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    aliases: ['tiktok', 'tik tok', 'ٹک ٹاک'],
    androidPackage: 'com.zhiliaoapp.musically',
    webFallbackUrl: 'https://www.tiktok.com',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    aliases: ['facebook', 'fb', 'فیس بک'],
    androidPackage: 'com.facebook.katana',
    webFallbackUrl: 'https://www.facebook.com',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    aliases: ['telegram', 'tg', 'ٹیلی گرام'],
    androidPackage: 'org.telegram.messenger',
    webFallbackUrl: 'https://web.telegram.org',
  },
  {
    id: 'spotify',
    label: 'Spotify',
    aliases: ['spotify', 'music', 'سپوٹیفائی', 'میوزک'],
    androidPackage: 'com.spotify.music',
    webFallbackUrl: 'https://open.spotify.com',
  },
  {
    id: 'playstore',
    label: 'Play Store',
    aliases: ['google play store', 'play store', 'playstore', 'پلے اسٹور', 'پلے سٹور'],
    androidPackage: 'com.android.vending',
    webFallbackUrl: 'https://play.google.com/store',
  },
  {
    id: 'settings',
    label: 'Phone Settings',
    aliases: ['phone settings', 'device settings', 'mobile settings', 'settings', 'setting', 'سیٹنگز', 'سیٹنگ'],
    androidPackage: 'com.android.settings',
    requiresNativeApk: true,
  },
  {
    id: 'calculator',
    label: 'Calculator',
    aliases: ['calculator', 'calc', 'hisab', 'کیلکولیٹر', 'حساب'],
    androidPackage: 'com.google.android.calculator',
    alternatePackages: [
      'com.android.calculator2',
      'com.sec.android.app.popupcalculator',
      'com.miui.calculator',
    ],
    requiresNativeApk: true,
  },
  {
    id: 'clock',
    label: 'Clock & Alarms',
    aliases: ['clock', 'deskclock', 'alarm app', 'ghari', 'گھڑی', 'کلاک'],
    androidPackage: 'com.google.android.deskclock',
    alternatePackages: ['com.android.deskclock', 'com.sec.android.app.clockpackage'],
    requiresNativeApk: true,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    aliases: ['calendar', 'taqweem', 'کیلنڈر'],
    androidPackage: 'com.google.android.calendar',
    webFallbackUrl: 'https://calendar.google.com',
  },
  {
    id: 'photos',
    label: 'Photos / Gallery',
    aliases: ['google photos', 'photos', 'gallery', 'tasveerein', 'گیلری', 'تصویریں', 'فوٹوز'],
    androidPackage: 'com.google.android.apps.photos',
    alternatePackages: ['com.sec.android.gallery3d'],
    webFallbackUrl: 'https://photos.google.com',
  },
  {
    id: 'messages',
    label: 'Messages (SMS)',
    aliases: ['text messages', 'messages', 'sms', 'پیغامات', 'میسجز'],
    androidPackage: 'com.google.android.apps.messaging',
    requiresNativeApk: true,
  },
  {
    id: 'dialer',
    label: 'Phone Dialer',
    aliases: ['phone dialer', 'phone app', 'dialer', 'ڈائلر', 'فون ایپ'],
    androidPackage: 'com.google.android.dialer',
    requiresNativeApk: true,
  },
  {
    id: 'contacts',
    label: 'Contacts',
    aliases: ['contacts', 'phonebook', 'کانٹیکٹس', 'نمبر بک'],
    androidPackage: 'com.google.android.contacts',
    requiresNativeApk: true,
  },
  {
    id: 'twitter',
    label: 'X (Twitter)',
    aliases: ['twitter', 'x app', 'ٹویٹر'],
    androidPackage: 'com.twitter.android',
    webFallbackUrl: 'https://x.com',
  },
  {
    id: 'snapchat',
    label: 'Snapchat',
    aliases: ['snapchat', 'snap', 'اسنیپ چیٹ'],
    androidPackage: 'com.snapchat.android',
  },
  {
    id: 'netflix',
    label: 'Netflix',
    aliases: ['netflix', 'نیٹ فلکس'],
    androidPackage: 'com.netflix.mediaclient',
    webFallbackUrl: 'https://www.netflix.com',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    aliases: ['linkedin', 'لنکڈ ان'],
    androidPackage: 'com.linkedin.android',
    webFallbackUrl: 'https://www.linkedin.com',
  },
  // Popular Pakistani Apps
  {
    id: 'jazzcash',
    label: 'JazzCash',
    aliases: ['jazzcash', 'jazz cash', 'جاز کیش'],
    androidPackage: 'com.techlogix.mobilinkcustomer',
    webFallbackUrl: 'https://www.jazzcash.com.pk',
  },
  {
    id: 'easypaisa',
    label: 'Easypaisa',
    aliases: ['easypaisa', 'easy paisa', 'ایزی پیسہ'],
    androidPackage: 'pk.com.telenor.phoenix',
    webFallbackUrl: 'https://easypaisa.com.pk',
  },
  {
    id: 'daraz',
    label: 'Daraz',
    aliases: ['daraz', 'daraz pk', 'دراز'],
    androidPackage: 'com.daraz.android',
    webFallbackUrl: 'https://www.daraz.pk',
  },
  {
    id: 'indrive',
    label: 'inDrive',
    aliases: ['indrive', 'in drive', 'indriver', 'ان ڈرائیو'],
    androidPackage: 'sinet.startup.inDriver',
  },
  {
    id: 'careem',
    label: 'Careem',
    aliases: ['careem', 'کریم'],
    androidPackage: 'com.careem.acma',
    webFallbackUrl: 'https://www.careem.com',
  },
  {
    id: 'foodpanda',
    label: 'foodpanda',
    aliases: ['foodpanda', 'food panda', 'فوڈ پانڈا'],
    androidPackage: 'com.global.foodpanda.android',
    webFallbackUrl: 'https://www.foodpanda.pk',
  },
  {
    id: 'bykea',
    label: 'Bykea',
    aliases: ['bykea', 'بائیکیا'],
    androidPackage: 'com.bykea.pk',
  },
  {
    id: 'yango',
    label: 'Yango',
    aliases: ['yango', 'یانگو'],
    androidPackage: 'com.yandex.yango',
  },
  {
    id: 'olx',
    label: 'OLX Pakistan',
    aliases: ['olx', 'olx pakistan', 'او ایل ایکس'],
    androidPackage: 'com.olx.pk',
    webFallbackUrl: 'https://www.olx.com.pk',
  },
  {
    id: 'zameen',
    label: 'Zameen',
    aliases: ['zameen', 'zameen com', 'زمین'],
    androidPackage: 'com.zameen.zameenapp',
    webFallbackUrl: 'https://www.zameen.com',
  },
  {
    id: 'sadapay',
    label: 'SadaPay',
    aliases: ['sadapay', 'sada pay', 'سادہ پے'],
    androidPackage: 'com.sadapay.app',
  },
  {
    id: 'nayapay',
    label: 'NayaPay',
    aliases: ['nayapay', 'naya pay', 'نیا پے'],
    androidPackage: 'com.nayapay.app',
  },
  {
    id: 'meezan',
    label: 'Meezan Bank',
    aliases: ['meezan', 'meezan bank', 'میزان بینک'],
    androidPackage: 'com.meezanbank.mb',
  },
  {
    id: 'hbl',
    label: 'HBL Mobile',
    aliases: ['hbl', 'hbl mobile', 'ایچ بی ایل'],
    androidPackage: 'com.hbl.android.hblmobilebanking',
  },
  {
    id: 'jazzworld',
    label: 'Jazz World (SIMOSA)',
    aliases: ['jazz world', 'jazzworld', 'simosa', 'جاز ورلڈ'],
    androidPackage: 'com.jazz.jazzworld',
  },
  {
    id: 'myzong',
    label: 'My Zong',
    aliases: ['my zong', 'myzong', 'zong app', 'مائی زونگ'],
    androidPackage: 'com.zong.customercare',
  },
  {
    id: 'mytelenor',
    label: 'My Telenor',
    aliases: ['my telenor', 'mytelenor', 'telenor app', 'مائی ٹیلی نار'],
    androidPackage: 'com.telenor.telenor',
  },
  {
    id: 'ufone',
    label: 'My Ufone',
    aliases: ['my ufone', 'ufone app', 'ufone', 'یو فون'],
    androidPackage: 'com.ufone.selfcare',
  },
];

export function isNativeAndroidApk(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function isWebContactPickerSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'contacts' in navigator &&
    typeof (navigator as any).contacts?.select === 'function'
  );
}

export function sanitizePhoneForWhatsApp(rawPhone: string): string {
  const cleaned = (rawPhone || '').replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    return cleaned.slice(1);
  }
  // Local Pakistani number format 03XXXXXXXXX -> 923XXXXXXXXX
  if (cleaned.startsWith('03') && cleaned.length === 11) {
    return `92${cleaned.slice(1)}`;
  }
  return cleaned;
}

export function sanitizePhoneForDialer(rawPhone: string): string {
  return (rawPhone || '').replace(/[^\d+*#]/g, '');
}

export async function checkContactsPermissionNative(): Promise<{
  granted: boolean;
  state: 'granted' | 'denied' | 'prompt';
}> {
  if (!isNativeAndroidApk()) {
    return { granted: false, state: 'prompt' };
  }
  try {
    const res = await UrfiDeviceBridge.checkContactsPermission();
    const state =
      res.granted || res.state === 'granted'
        ? 'granted'
        : res.state === 'denied'
        ? 'denied'
        : 'prompt';
    return { granted: Boolean(res.granted), state };
  } catch {
    return { granted: false, state: 'prompt' };
  }
}

export async function requestContactsPermissionNative(): Promise<{
  granted: boolean;
  state: 'granted' | 'denied' | 'prompt';
}> {
  if (!isNativeAndroidApk()) {
    return { granted: false, state: 'prompt' };
  }
  try {
    const res = await UrfiDeviceBridge.requestContactsPermission();
    const state =
      res.granted || res.state === 'granted'
        ? 'granted'
        : res.state === 'denied'
        ? 'denied'
        : 'prompt';
    return { granted: Boolean(res.granted), state };
  } catch {
    return { granted: false, state: 'prompt' };
  }
}

export async function pickNativeAndroidContact(): Promise<{
  picked: boolean;
  cancelled?: boolean;
  contact?: QuickContact;
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      picked: false,
      error: 'Native Android Contacts Picker sirf packaged Android APK mein chalta hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.pickContact();
    if (res.picked && res.phone) {
      return {
        picked: true,
        contact: {
          id: `android-pick-${Date.now()}`,
          name: (res.name || res.phone).trim(),
          phone: res.phone.trim(),
          whatsappEnabled: true,
          source: 'android',
          updatedAt: Date.now(),
        },
      };
    }
    return {
      picked: false,
      cancelled: Boolean(res.cancelled),
      error: res.error,
    };
  } catch (err: any) {
    return {
      picked: false,
      error: err?.message || 'Android Contacts Picker open nahi ho saka.',
    };
  }
}

export async function pickContactFromDeviceBrowser(): Promise<QuickContact | null> {
  if (!isWebContactPickerSupported()) {
    return null;
  }
  try {
    const picked = await (navigator as any).contacts.select(['name', 'tel'], {
      multiple: false,
    });
    const first = Array.isArray(picked) ? picked[0] : null;
    if (!first) return null;
    const name = Array.isArray(first.name) ? first.name[0] : String(first.name || '');
    const phone = Array.isArray(first.tel) ? first.tel[0] : String(first.tel || '');
    if (!phone.trim()) return null;
    return {
      id: `picker-${Date.now()}`,
      name: name.trim() || phone.trim(),
      phone: phone.trim(),
      whatsappEnabled: true,
      source: 'picker',
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export async function searchNativeAndroidContacts(query: string): Promise<{
  supported: boolean;
  permissionGranted: boolean;
  contacts: QuickContact[];
}> {
  if (!isNativeAndroidApk()) {
    return { supported: false, permissionGranted: false, contacts: [] };
  }
  try {
    const res = await UrfiDeviceBridge.searchContacts({ query });
    return {
      supported: true,
      permissionGranted: Boolean(res.permissionGranted),
      contacts: (res.contacts || []).map((c, idx) => ({
        id: `android-${idx}-${c.phone}`,
        name: c.name,
        phone: c.phone,
        whatsappEnabled: true,
        source: 'android',
        updatedAt: Date.now(),
      })),
    };
  } catch {
    return { supported: true, permissionGranted: false, contacts: [] };
  }
}

export interface WhatsAppCloudStatusResult {
  cloudApiConfigured: boolean;
  tokenValid?: boolean;
  diagnosticCode?:
    | 'valid'
    | 'missing'
    | 'placeholder'
    | 'invalid_phone_id'
    | 'invalid_token'
    | 'network_error';
  apiVersion?: string;
  webhookConfigured?: boolean;
  verifiedName?: string;
  displayPhoneNumber?: string;
  qualityRating?: string;
  codeVerificationStatus?: string;
  verificationError?: string;
}

export interface WhatsAppDeliveryStatusResult {
  found: boolean;
  messageId: string;
  status: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown';
  recipientWaId?: string;
  acceptedAt?: number;
  updatedAt?: number;
  errorCode?: number;
  errorMessage?: string;
  source?: 'api-response' | 'meta-webhook';
  webhookConfigured: boolean;
}

export async function getWhatsAppCloudStatus(verify = false): Promise<WhatsAppCloudStatusResult> {
  try {
    const res = await fetch(`/api/whatsapp/status${verify ? '?verify=true' : ''}`, { method: 'GET' });
    if (!res.ok) return { cloudApiConfigured: false, diagnosticCode: 'network_error' };
    const data = await res.json();
    return {
      cloudApiConfigured: Boolean(data?.cloudApiConfigured),
      tokenValid: typeof data?.tokenValid === 'boolean' ? data.tokenValid : undefined,
      diagnosticCode: data?.diagnosticCode,
      apiVersion: data?.apiVersion,
      webhookConfigured: Boolean(data?.webhookConfigured),
      verifiedName: data?.verifiedName,
      displayPhoneNumber: data?.displayPhoneNumber,
      qualityRating: data?.qualityRating,
      codeVerificationStatus: data?.codeVerificationStatus,
      verificationError: data?.verificationError,
    };
  } catch {
    return { cloudApiConfigured: false, diagnosticCode: 'network_error' };
  }
}

export async function checkWhatsAppDeliveryStatus(
  messageId: string
): Promise<WhatsAppDeliveryStatusResult> {
  const cleanId = (messageId || '').trim();
  if (!cleanId) {
    return { found: false, messageId: '', status: 'unknown', webhookConfigured: false };
  }
  try {
    const res = await fetch(`/api/whatsapp/delivery/${encodeURIComponent(cleanId)}`, {
      method: 'GET',
    });
    if (!res.ok) {
      return { found: false, messageId: cleanId, status: 'unknown', webhookConfigured: false };
    }
    const data = await res.json();
    return {
      found: Boolean(data?.found),
      messageId: cleanId,
      status: data?.status || 'unknown',
      recipientWaId: data?.recipientWaId,
      acceptedAt: data?.acceptedAt,
      updatedAt: data?.updatedAt,
      errorCode: data?.errorCode,
      errorMessage: data?.errorMessage,
      source: data?.source,
      webhookConfigured: Boolean(data?.webhookConfigured),
    };
  } catch {
    return { found: false, messageId: cleanId, status: 'unknown', webhookConfigured: false };
  }
}

export async function sendViaWhatsAppCloudApi(params: {
  phoneNumber: string;
  message: string;
}): Promise<{
  ok: boolean;
  configured: boolean;
  messageId?: string;
  messageStatus?: string;
  recipientWaId?: string;
  webhookConfigured?: boolean;
  error?: string;
}> {
  const digits = sanitizePhoneForWhatsApp(params.phoneNumber);
  if (!digits || digits.length < 7) {
    return {
      ok: false,
      configured: true,
      error: 'Valid international WhatsApp phone number darkar hai.',
    };
  }
  if (!params.message.trim()) {
    return {
      ok: false,
      configured: true,
      error: 'WhatsApp Business Cloud API ke liye message text khali nahi ho sakta.',
    };
  }
  try {
    const res = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: digits,
        message: params.message.trim(),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.messageId) {
      return {
        ok: false,
        configured: data?.configured !== false,
        error: data?.error || `WhatsApp Cloud API request fail ho gayi (${res.status}).`,
      };
    }
    return {
      ok: true,
      configured: true,
      messageId: String(data.messageId),
      messageStatus: String(data.messageStatus || 'accepted'),
      recipientWaId: data.recipientWaId ? String(data.recipientWaId) : undefined,
      webhookConfigured: Boolean(data.webhookConfigured),
    };
  } catch (err: any) {
    return {
      ok: false,
      configured: false,
      error: err?.message || 'WhatsApp Cloud API server se rabta nahi ho saka.',
    };
  }
}

export async function executeWhatsAppSend(params: {
  phoneNumber: string;
  message: string;
  mode?: 'auto' | 'cloud-api' | 'whatsapp-app';
}): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link' | 'whatsapp-cloud-api';
  deliveryMode: 'cloud-api-sent' | 'opened-app-manual-send' | 'failed';
  requiresManualSend: boolean;
  messageId?: string;
  messageStatus?: string;
  recipientWaId?: string;
  webhookConfigured?: boolean;
  packageUsed?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  error?: string;
}> {
  const digits = sanitizePhoneForWhatsApp(params.phoneNumber);
  if (!digits || digits.length < 7) {
    return {
      ok: false,
      channel: isNativeAndroidApk() ? 'capacitor-android' : 'web-deep-link',
      deliveryMode: 'failed',
      requiresManualSend: false,
      error: 'Valid phone number mojood nahi hai. Barah-e-karam sahi number darj karein.',
    };
  }

  const mode = params.mode || 'auto';
  if (mode === 'cloud-api') {
    const apiRes = await sendViaWhatsAppCloudApi({
      phoneNumber: digits,
      message: params.message,
    });
    if (apiRes.ok) {
      return {
        ok: true,
        channel: 'whatsapp-cloud-api',
        deliveryMode: 'cloud-api-sent',
        requiresManualSend: false,
        messageId: apiRes.messageId,
        messageStatus: apiRes.messageStatus,
        recipientWaId: apiRes.recipientWaId,
        webhookConfigured: apiRes.webhookConfigured,
      };
    }
    return {
      ok: false,
      channel: 'whatsapp-cloud-api',
      deliveryMode: 'failed',
      requiresManualSend: false,
      error: apiRes.error,
    };
  }

  let fallbackUsed = false;
  let fallbackReason: string | undefined;

  if (mode === 'auto' && params.message.trim()) {
    const status = await getWhatsAppCloudStatus(true);
    if (status.cloudApiConfigured && status.tokenValid === true) {
      const apiRes = await sendViaWhatsAppCloudApi({
        phoneNumber: digits,
        message: params.message,
      });
      if (apiRes.ok) {
        return {
          ok: true,
          channel: 'whatsapp-cloud-api',
          deliveryMode: 'cloud-api-sent',
          requiresManualSend: false,
          messageId: apiRes.messageId,
          messageStatus: apiRes.messageStatus,
          recipientWaId: apiRes.recipientWaId,
          webhookConfigured: apiRes.webhookConfigured,
        };
      }
      fallbackUsed = true;
      fallbackReason = apiRes.error || 'WhatsApp Cloud API request fail hui.';
    } else if (
      status.cloudApiConfigured ||
      status.diagnosticCode === 'placeholder' ||
      status.diagnosticCode === 'invalid_phone_id' ||
      status.diagnosticCode === 'invalid_token'
    ) {
      fallbackUsed = true;
      fallbackReason =
        status.verificationError ||
        'WhatsApp Cloud API credentials invalid hain — standard WhatsApp intent par fallback kiya gaya.';
    }
  }

  if (isNativeAndroidApk()) {
    try {
      const res = await UrfiDeviceBridge.openWhatsApp({
        phoneNumber: digits,
        text: params.message,
      });
      if (res.launched) {
        return {
          ok: true,
          channel: 'capacitor-android',
          deliveryMode: 'opened-app-manual-send',
          requiresManualSend: true,
          packageUsed: res.packageUsed,
          fallbackUsed,
          fallbackReason,
        };
      }
      return {
        ok: false,
        channel: 'capacitor-android',
        deliveryMode: 'failed',
        requiresManualSend: false,
        fallbackUsed,
        fallbackReason,
        error: res.detail || 'WhatsApp open nahi ho saka.',
      };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        deliveryMode: 'failed',
        requiresManualSend: false,
        fallbackUsed,
        fallbackReason,
        error: err?.message || 'Android WhatsApp bridge se rabta fail ho gaya.',
      };
    }
  }

  const encodedText = encodeURIComponent(params.message || '');
  const deepLinkUrl = `https://wa.me/${digits}?text=${encodedText}`;
  try {
    const win = window.open(deepLinkUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      return {
        ok: false,
        channel: 'web-deep-link',
        deliveryMode: 'failed',
        requiresManualSend: false,
        fallbackUsed,
        fallbackReason,
        error: 'Browser ne WhatsApp window block kar di (Popup blocked). Popups allow karein ya Android APK use karein.',
      };
    }
    return {
      ok: true,
      channel: 'web-deep-link',
      deliveryMode: 'opened-app-manual-send',
      requiresManualSend: true,
      fallbackUsed,
      fallbackReason,
    };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'web-deep-link',
      deliveryMode: 'failed',
      requiresManualSend: false,
      fallbackUsed,
      fallbackReason,
      error: err?.message || 'WhatsApp link open nahi ho saka.',
    };
  }
}

export async function executePhoneCall(params: {
  phoneNumber: string;
}): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  const cleanNumber = sanitizePhoneForDialer(params.phoneNumber);
  if (!cleanNumber || cleanNumber.length < 3) {
    return {
      ok: false,
      channel: isNativeAndroidApk() ? 'capacitor-android' : 'web-deep-link',
      error: 'Valid phone number darj karein taa ke call start ho sake.',
    };
  }

  if (isNativeAndroidApk()) {
    try {
      const res = await UrfiDeviceBridge.dialPhone({ phoneNumber: cleanNumber });
      return res.launched
        ? { ok: true, channel: 'capacitor-android' }
        : { ok: false, channel: 'capacitor-android', error: res.detail || 'Phone dialer open nahi ho saka.' };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        error: err?.message || 'Android dialer bridge fail ho gaya.',
      };
    }
  }

  try {
    const link = document.createElement('a');
    link.href = `tel:${cleanNumber}`;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { ok: true, channel: 'web-deep-link' };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'web-deep-link',
      error: err?.message || 'Is browser se phone call dialer open nahi ho saka.',
    };
  }
}

export async function executeOpenInstalledApp(app: KnownMobileApp): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  launchedPackage?: string;
  launchMethod?: string;
  isBrowserPreview?: boolean;
  webOpened?: boolean;
  error?: string;
}> {
  if (isNativeAndroidApk()) {
    if (app.id === 'settings') {
      return executeOpenDeviceSetting('general');
    }
    try {
      const res = await UrfiDeviceBridge.launchApp({
        appId: app.id,
        packageName: app.androidPackage,
        alternatePackages: app.alternatePackages,
        appLabel: app.label,
        query: app.label,
      });
      if (res.launched) {
        return {
          ok: true,
          channel: 'capacitor-android',
          launchedPackage: res.packageName || app.androidPackage,
          launchMethod: res.method,
        };
      }
      return {
        ok: false,
        channel: 'capacitor-android',
        error:
          res.detail ||
          `${app.label} is device par install ya available nahi mila.`,
      };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        error: err?.message || `${app.label} open karne mein masla aya.`,
      };
    }
  }

  // Browser preview: never pretend an installed Android APK app was launched
  if (app.webFallbackUrl) {
    const win = window.open(app.webFallbackUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      return {
        ok: false,
        channel: 'web-deep-link',
        isBrowserPreview: true,
        error: `Browser preview native Android app (${app.androidPackage}) launch nahi kar sakta, aur popup block hone ki wajah se web link bhi open nahi hua.`,
      };
    }
    return {
      ok: true,
      channel: 'web-deep-link',
      isBrowserPreview: true,
      webOpened: true,
    };
  }

  return {
    ok: false,
    channel: 'web-deep-link',
    isBrowserPreview: true,
    error: `${app.label} browser preview mein launch nahi ho sakta kyunke browser Android intents (UrfiDeviceBridgePlugin + PackageManager + <queries>) run nahi kar sakta. Packaged Android APK install karein.`,
  };
}

export async function executeOpenDeviceSetting(settingKey: string): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  if (isNativeAndroidApk()) {
    try {
      const res = await UrfiDeviceBridge.openSystemSettings({ settingKey });
      return res.launched
        ? { ok: true, channel: 'capacitor-android' }
        : { ok: false, channel: 'capacitor-android', error: res.detail || 'System setting open nahi ho saki.' };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        error: err?.message || 'Android Settings bridge error.',
      };
    }
  }

  return {
    ok: false,
    channel: 'web-deep-link',
    error:
      'Web browser security ki wajah se mobile ke Wi-Fi, Bluetooth ya System Settings directly change nahi ho sakte. Android APK package mein ye settings shortcut kaam karta hai.',
  };
}

export async function getNotificationAccessStatusNative(): Promise<{ enabled: boolean }> {
  if (!isNativeAndroidApk()) return { enabled: false };
  try {
    return await UrfiDeviceBridge.getNotificationAccessStatus();
  } catch {
    return { enabled: false };
  }
}

export async function fetchNativeNotifications(): Promise<{
  ok: boolean;
  requiresApk: boolean;
  notifications: NativeNotificationItem[];
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      ok: false,
      requiresApk: true,
      notifications: [],
      error:
        'Web browser doosri apps ki notifications nahi parh sakta. Android APK install karke Settings > Notification Access mein URFI ko allow karein.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.getActiveNotifications();
    if (!res.enabled) {
      return {
        ok: false,
        requiresApk: false,
        notifications: [],
        error: 'Android Settings > Notification Access mein URFI AI ko abhi enable nahi kiya gaya.',
      };
    }
    return {
      ok: true,
      requiresApk: false,
      notifications: res.notifications || [],
    };
  } catch (err: any) {
    return {
      ok: false,
      requiresApk: false,
      notifications: [],
      error: err?.message || 'Notifications fetch nahi ho sakin.',
    };
  }
}

export async function fetchInstalledAndroidApps(): Promise<{
  supported: boolean;
  apps: InstalledMobileApp[];
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      supported: false,
      apps: [],
      error:
        'Web browser security ki wajah se mobile mein install apps ki list query nahi ki ja sakti. Android APK build mein PackageManager tamam launcher apps list karta hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.getInstalledApps();
    const sorted = [...(res.apps || [])].sort((a, b) => a.label.localeCompare(b.label));
    return {
      supported: true,
      apps: sorted,
    };
  } catch (err: any) {
    return {
      supported: true,
      apps: [],
      error: err?.message || 'Installed apps list fetch nahi ho saki.',
    };
  }
}

export async function launchAppByQuery(
  queryOrLabel: string,
  preferredPackage?: string
): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  launchedLabel?: string;
  launchedPackage?: string;
  launchMethod?: string;
  isBrowserPreview?: boolean;
  webOpened?: boolean;
  error?: string;
}> {
  const cleanQuery = (queryOrLabel || '')
    .trim()
    .replace(/^(?:hey\s+|ok\s+|okay\s+|please\s+)?(?:urfi|عرفی)[,،:\s]+/i, '')
    .replace(/[.,!؟۔"']+$/g, '')
    .trim();
  const normalizedQuery = cleanQuery
    .toLowerCase()
    .replace(/\b(open|launch|start|kholo|khol\s*do|khol\s*dein|chalao|chala\s*do|karo|app|please|urfi|my|the)\b/gi, '')
    .replace(/(کھولو|کھول\s*دو|کھول\s*دیں|اوپن\s*کرو|چلاؤ|شروع\s*کرو|ایپ)/g, '')
    .replace(/[.,!؟۔"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const known = KNOWN_MOBILE_APPS.find(
    (app) =>
      (preferredPackage &&
        (app.androidPackage === preferredPackage ||
          app.alternatePackages?.includes(preferredPackage))) ||
      app.id.toLowerCase() === cleanQuery.toLowerCase() ||
      app.id.toLowerCase() === normalizedQuery ||
      app.label.toLowerCase() === cleanQuery.toLowerCase() ||
      app.label.toLowerCase() === normalizedQuery ||
      app.aliases.some(
        (alias) =>
          alias.toLowerCase() === cleanQuery.toLowerCase() ||
          alias.toLowerCase() === normalizedQuery
      )
  );

  if (known) {
    const res = await executeOpenInstalledApp(known);
    return {
      ...res,
      launchedLabel: known.label,
    };
  }

  if (isNativeAndroidApk()) {
    try {
      const res = await UrfiDeviceBridge.launchApp({
        packageName: preferredPackage || '',
        appLabel: cleanQuery || 'App',
        query: normalizedQuery || cleanQuery,
      });
      if (res.launched) {
        return {
          ok: true,
          channel: 'capacitor-android',
          launchedLabel: res.appLabel || cleanQuery,
          launchedPackage: res.packageName || preferredPackage,
          launchMethod: res.method,
        };
      }
      return {
        ok: false,
        channel: 'capacitor-android',
        error: res.detail || `"${cleanQuery}" is device par install ya available nahi mila.`,
      };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        error: err?.message || `"${cleanQuery}" open karne mein masla aya.`,
      };
    }
  }

  return {
    ok: false,
    channel: 'web-deep-link',
    isBrowserPreview: true,
    error: `"${cleanQuery || 'App'}" browser preview mein check ya launch nahi ho sakti. Installed Android apps launch karne ke liye packaged Android APK mein UrfiDeviceBridgePlugin (PackageManager + Android <queries>) zaroori hai.`,
  };
}

export async function getFlashlightHardwareStatus(): Promise<{
  supported: boolean;
  enabled: boolean;
  detail?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      supported: false,
      enabled: false,
      detail: 'Web browser device ki flashlight LED directly control nahi kar sakta. Android APK build mein CameraManager.setTorchMode chalta hai.',
    };
  }
  try {
    return await UrfiDeviceBridge.getFlashlightStatus();
  } catch (err: any) {
    return {
      supported: false,
      enabled: false,
      detail: err?.message || 'Flashlight status check fail hua.',
    };
  }
}

export async function setDeviceFlashlight(enabled: boolean): Promise<{
  ok: boolean;
  enabled: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      ok: false,
      enabled: false,
      channel: 'web-deep-link',
      error:
        'Browser sandbox hardware flashlight ko toggle nahi kar sakta. Native Android APK mein URFI real torch LED on/off karti hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.setFlashlight({ enabled });
    if (res.supported) {
      return {
        ok: true,
        enabled: Boolean(res.enabled),
        channel: 'capacitor-android',
      };
    }
    return {
      ok: false,
      enabled: false,
      channel: 'capacitor-android',
      error: res.detail || 'Is device par flashlight toggle nahi ho saki.',
    };
  } catch (err: any) {
    return {
      ok: false,
      enabled: false,
      channel: 'capacitor-android',
      error: err?.message || 'Flashlight control error.',
    };
  }
}

export async function getDeviceVolumeStatus(
  stream: 'media' | 'ring' | 'alarm' | 'call' = 'media'
): Promise<{
  supported: boolean;
  percent: number;
  detail?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      supported: false,
      percent: 70,
      detail: 'Browser system volume read/write nahi kar sakta; device volume control Android APK mein AudioManager se chalta hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.getVolumeStatus({ stream });
    return {
      supported: Boolean(res.supported),
      percent: typeof res.percent === 'number' ? res.percent : 70,
      detail: res.detail,
    };
  } catch (err: any) {
    return {
      supported: false,
      percent: 70,
      detail: err?.message || 'Volume status unavailable.',
    };
  }
}

export async function setDeviceVolume(params: {
  stream?: 'media' | 'ring' | 'alarm' | 'call';
  levelPercent?: number;
  direction?: 'up' | 'down' | 'mute';
}): Promise<{
  ok: boolean;
  percent?: number;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      ok: false,
      channel: 'web-deep-link',
      error:
        'Browser security ki wajah se mobile ka system volume directly change nahi ho sakta. Android APK mein AudioManager media/ring/alarm volume adjust karta hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.setDeviceVolume({
      stream: params.stream || 'media',
      levelPercent: params.levelPercent,
      direction: params.direction,
    });
    if (res.ok) {
      return {
        ok: true,
        percent: res.percent,
        channel: 'capacitor-android',
      };
    }
    return {
      ok: false,
      channel: 'capacitor-android',
      error: res.detail || 'Volume change nahi ho saka.',
    };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'capacitor-android',
      error: err?.message || 'Android volume bridge error.',
    };
  }
}

export async function scheduleNativeAndroidAlarm(params: {
  hour: number;
  minute: number;
  label?: string;
}): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  if (!isNativeAndroidApk()) {
    return {
      ok: false,
      channel: 'web-deep-link',
      error: 'Native Android Clock app intent sirf Android APK mein khulta hai; web par URFI built-in alarm scheduler active hai.',
    };
  }
  try {
    const res = await UrfiDeviceBridge.setNativeAlarm({
      hour: params.hour,
      minute: params.minute,
      label: params.label || 'URFI Alarm',
    });
    return res.launched
      ? { ok: true, channel: 'capacitor-android' }
      : { ok: false, channel: 'capacitor-android', error: res.detail || 'Native Clock alarm set nahi ho saka.' };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'capacitor-android',
      error: err?.message || 'Android Clock bridge error.',
    };
  }
}

export async function openGoogleMapsNavigation(params: {
  destination?: string;
  mode?: 'search' | 'navigate';
}): Promise<{
  ok: boolean;
  channel: 'capacitor-android' | 'web-deep-link';
  error?: string;
}> {
  const destination = (params.destination || '').trim();
  const mode = params.mode || (destination ? 'navigate' : 'search');

  if (isNativeAndroidApk()) {
    try {
      const res = await UrfiDeviceBridge.openMapsNavigation({ destination, mode });
      return res.launched
        ? { ok: true, channel: 'capacitor-android' }
        : { ok: false, channel: 'capacitor-android', error: res.detail || 'Google Maps open nahi ho saka.' };
    } catch (err: any) {
      return {
        ok: false,
        channel: 'capacitor-android',
        error: err?.message || 'Android Google Maps bridge error.',
      };
    }
  }

  const url = destination
    ? mode === 'navigate'
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`
    : 'https://maps.google.com';

  try {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      return {
        ok: false,
        channel: 'web-deep-link',
        error: 'Browser ne Google Maps popup block kar diya. Popups allow karein.',
      };
    }
    return { ok: true, channel: 'web-deep-link' };
  } catch (err: any) {
    return {
      ok: false,
      channel: 'web-deep-link',
      error: err?.message || 'Google Maps link open nahi ho saka.',
    };
  }
}

export function isSensitiveNotification(text: string, packageName = ''): boolean {
  const combined = `${packageName} ${text}`.toLowerCase();
  return (
    /\b(otp|one[\s-]*time|verification\s*code|verify\s*code|pin\b|cvv|password|passcode|mpin|tpin|2fa|auth\s*code)\b/i.test(
      combined
    ) ||
    /\b(easypaisa|jazzcash|sadapay|nayapay|meezan|hbl|ubl|alfalah|mcb|faysal|bank)\b/i.test(
      combined
    ) ||
    /کود|او\s*ٹی\s*پی|پن\s*کوڈ/.test(text)
  );
}

export function redactSensitiveNotificationText(
  text: string,
  packageName = ''
): { maskedText: string; isSensitive: boolean } {
  const raw = text || '';
  const sensitive = isSensitiveNotification(raw, packageName);
  if (!sensitive) {
    return { maskedText: raw, isSensitive: false };
  }

  let masked = raw
    // Mask 4-8 digit OTPs, PINs, or account fragments
    .replace(/\b(\d{4,8})\b/g, '••••')
    // Mask currency amounts (PKR / Rs / USD) in sensitive banking notifications
    .replace(/\b(?:rs\.?|pkr|usd|\$)\s*[\d,]+(?:\.\d{1,2})?/gi, 'Rs. ••••');

  if (masked === raw) {
    masked = '[Private / Sensitive content hidden — tap Reveal to view]';
  }
  return { maskedText: masked, isSensitive: true };
}

export type AudioOutputRoute = 'speaker' | 'bluetooth' | 'wired';

export interface NativeVoiceAudioStatus {
  supported: boolean;
  focusGranted: boolean;
  route: AudioOutputRoute;
  mediaVolumePercent: number;
  isMuted: boolean;
}

export async function ensureNativeMicPermission(): Promise<{
  granted: boolean;
  deniedMessage?: string;
}> {
  if (!isNativeAndroidApk()) {
    return { granted: true };
  }
  try {
    const check = await UrfiDeviceBridge.checkMicrophonePermission();
    if (check.granted) {
      return { granted: true };
    }
    const req = await UrfiDeviceBridge.requestMicrophonePermission();
    if (req.granted) {
      return { granted: true };
    }
    return {
      granted: false,
      deniedMessage:
        'Android Microphone permission allow nahi hai. App Settings mein ja kar Microphone allow karein.',
    };
  } catch {
    return { granted: true };
  }
}

export async function ensureNativeCameraPermission(): Promise<{
  granted: boolean;
  deniedMessage?: string;
}> {
  if (!isNativeAndroidApk()) {
    return { granted: true };
  }
  try {
    const check = await UrfiDeviceBridge.checkCameraPermission();
    if (check.granted) {
      return { granted: true };
    }
    const req = await UrfiDeviceBridge.requestCameraPermission();
    if (req.granted) {
      return { granted: true };
    }
    return {
      granted: false,
      deniedMessage:
        'Android Camera permission allow nahi hai. App Settings mein ja kar Camera allow karein.',
    };
  } catch {
    return { granted: true };
  }
}

export async function prepareNativeVoiceAudio(): Promise<NativeVoiceAudioStatus> {
  if (!isNativeAndroidApk()) {
    return {
      supported: false,
      focusGranted: true,
      route: 'speaker',
      mediaVolumePercent: 100,
      isMuted: false,
    };
  }
  try {
    const res = await UrfiDeviceBridge.prepareVoiceAudioSession();
    return {
      supported: true,
      focusGranted: Boolean(res.focusGranted),
      route: res.route || 'speaker',
      mediaVolumePercent: typeof res.mediaVolumePercent === 'number' ? res.mediaVolumePercent : 100,
      isMuted: Boolean(res.isMuted),
    };
  } catch {
    return {
      supported: false,
      focusGranted: true,
      route: 'speaker',
      mediaVolumePercent: 100,
      isMuted: false,
    };
  }
}

export async function releaseNativeVoiceAudio(): Promise<void> {
  if (!isNativeAndroidApk()) return;
  try {
    await UrfiDeviceBridge.releaseVoiceAudioSession();
  } catch (_) {}
}

export async function getNativeAudioRouteStatus(): Promise<NativeVoiceAudioStatus> {
  if (!isNativeAndroidApk()) {
    return {
      supported: false,
      focusGranted: true,
      route: 'speaker',
      mediaVolumePercent: 100,
      isMuted: false,
    };
  }
  try {
    const res = await UrfiDeviceBridge.getAudioRouteStatus();
    return {
      supported: Boolean(res.supported),
      focusGranted: true,
      route: res.route || 'speaker',
      mediaVolumePercent: typeof res.mediaVolumePercent === 'number' ? res.mediaVolumePercent : 100,
      isMuted: Boolean(res.isMuted),
    };
  } catch {
    return {
      supported: false,
      focusGranted: true,
      route: 'speaker',
      mediaVolumePercent: 100,
      isMuted: false,
    };
  }
}


