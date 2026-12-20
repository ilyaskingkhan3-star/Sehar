import { PendingMobileAction, QuickContact, UserLanguage } from '../types';
import {
  KNOWN_MOBILE_APPS,
  KnownMobileApp,
  isNativeAndroidApk,
  sanitizePhoneForDialer,
  searchNativeAndroidContacts,
} from './androidBridgeService';

const COMMON_URDU_NAMES_MAP: Record<string, string> = {
  'علی': 'ali',
  'احمد': 'ahmad',
  'امی': 'ammi',
  'ابو': 'abbu',
  'ابا': 'abba',
  'بھائی': 'bhai',
  'بلال': 'bilal',
  'عثمان': 'usman',
  'عمر': 'umar',
  'سعد': 'saad',
  'حمزہ': 'hamza',
  'حسن': 'hasan',
  'حسین': 'hussain',
  'فاطمہ': 'fatima',
  'عائشہ': 'ayesha',
  'سارہ': 'sara',
  'زینب': 'zainab',
  'الیاس': 'ilyas',
  'عمران': 'imran',
  'کامران': 'kamran',
  'فیصل': 'faisal',
  'سلمان': 'salman',
  'دانش': 'danish',
  'زیشان': 'zeeshan',
  'کاشف': 'kashif',
  'طارق': 'tariq',
  'ندیم': 'nadeem',
  'وسیم': 'wasim',
  'بابا': 'baba',
  'بھابھی': 'bhabhi',
  'بہن': 'behan',
  'آپا': 'aapa',
  'ماموں': 'mamoon',
  'چاچو': 'chachu',
  'خالہ': 'khala',
  'خالد': 'khalid',
  'ابوبکر': 'abubakar',
  'دوست': 'dost',
  'آفس': 'office',
  'گھر': 'ghar',
};

function normalizeContactToken(raw: string): string {
  const trimmed = (raw || '').trim().toLowerCase();
  if (!trimmed) return '';
  if (COMMON_URDU_NAMES_MAP[trimmed]) return COMMON_URDU_NAMES_MAP[trimmed];

  // Replace known Urdu name words inside multi-word strings
  let replaced = trimmed;
  for (const [urdu, latin] of Object.entries(COMMON_URDU_NAMES_MAP)) {
    if (replaced.includes(urdu)) {
      replaced = replaced.split(urdu).join(latin);
    }
  }
  return replaced.replace(/\s+/g, ' ').trim();
}

function canonicalPhoneDigits(phone: string): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function scoreContactMatch(query: string, contact: QuickContact): number {
  const rawQ = (query || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!rawQ) return 10;

  const normalizedQ = normalizeContactToken(rawQ);
  const qDigits = rawQ.replace(/[^\d]/g, '');
  const qTokens = normalizedQ.split(' ').filter(Boolean);

  const name = contact.name.toLowerCase().replace(/\s+/g, ' ');
  const alias = (contact.alias || '').toLowerCase().replace(/\s+/g, ' ');
  const phone = contact.phone.replace(/\s+/g, '');
  const phoneDigits = contact.phone.replace(/[^\d]/g, '');

  if (name === rawQ || name === normalizedQ || (alias && (alias === rawQ || alias === normalizedQ))) {
    return 100;
  }
  if (name.startsWith(rawQ) || name.startsWith(normalizedQ)) {
    return 80;
  }
  if (
    name.includes(rawQ) ||
    name.includes(normalizedQ) ||
    (normalizedQ && normalizedQ.includes(name)) ||
    (alias && (alias.includes(rawQ) || alias.includes(normalizedQ)))
  ) {
    return 65;
  }
  if (qTokens.length > 1 && qTokens.every((t) => name.includes(t) || alias.includes(t))) {
    return 55;
  }
  if (qDigits.length >= 4 && phoneDigits.includes(qDigits)) {
    return 50;
  }
  if (phone.includes(rawQ.replace(/\s+/g, ''))) {
    return 45;
  }
  return 0;
}

export function matchQuickContacts(query: string, contacts: QuickContact[]): QuickContact[] {
  const rawQ = (query || '').trim().toLowerCase();
  if (!rawQ) return contacts.slice(0, 8);

  return contacts
    .map((c) => ({ contact: c, score: scoreContactMatch(rawQ, c) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.contact);
}

/**
 * Combines saved QuickContacts with Android native device contacts (when permitted on APK)
 * using normalized deduplication and exact-match ranking.
 */
export async function lookupContactsWithAndroidFallback(
  query: string,
  savedContacts: QuickContact[],
  contactsConsentGranted: boolean
): Promise<{
  matches: QuickContact[];
  exactMatch: QuickContact | null;
  usedAndroidPhonebook: boolean;
  androidPermissionMissing: boolean;
}> {
  const rawQ = (query || '').trim();
  const localMatches = matchQuickContacts(rawQ, savedContacts);
  const searchKey = normalizeContactToken(rawQ) || rawQ;

  const pickExact = (list: QuickContact[]): QuickContact | null => {
    if (list.length === 0) return null;
    if (list.length === 1) return list[0];
    if (!rawQ) return null;
    const topScore = scoreContactMatch(rawQ, list[0]);
    const secondScore = scoreContactMatch(rawQ, list[1]);
    if (topScore >= 100 && secondScore < 100) return list[0];
    return null;
  };

  if (!isNativeAndroidApk()) {
    return {
      matches: localMatches,
      exactMatch: pickExact(localMatches),
      usedAndroidPhonebook: false,
      androidPermissionMissing: false,
    };
  }

  if (!contactsConsentGranted) {
    return {
      matches: localMatches,
      exactMatch: pickExact(localMatches),
      usedAndroidPhonebook: false,
      androidPermissionMissing: true,
    };
  }

  const nativeRes = await searchNativeAndroidContacts(searchKey);
  if (!nativeRes.permissionGranted) {
    return {
      matches: localMatches,
      exactMatch: pickExact(localMatches),
      usedAndroidPhonebook: false,
      androidPermissionMissing: true,
    };
  }

  const merged: QuickContact[] = [];
  const seenKeys = new Set<string>();
  for (const item of [...localMatches, ...nativeRes.contacts]) {
    const key = canonicalPhoneDigits(item.phone);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    merged.push(item);
  }

  const ranked = rawQ
    ? merged
        .map((c) => ({ contact: c, score: scoreContactMatch(rawQ, c) }))
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.contact)
    : merged.slice(0, 12);

  return {
    matches: ranked,
    exactMatch: pickExact(ranked),
    usedAndroidPhonebook: true,
    androidPermissionMissing: false,
  };
}

function extractPhoneCandidate(text: string): string {
  const match = text.match(/(?:\+?\d[\d\s\-()]{6,}\d)/);
  return match ? sanitizePhoneForDialer(match[0]) : '';
}

function cleanRecipientToken(raw: string): string {
  return raw
    .replace(/^(to|par|pe|per|ko|on|پر|کو)\s+/i, '')
    .replace(/\s+(ko|par|pe|per|on|whatsapp|پر|کو)$/i, '')
    .replace(/[.,!?؟۔"']+$/g, '')
    .trim();
}

export function findKnownAppFromText(text: string): KnownMobileApp | null {
  const raw = (text || '').trim();
  const lower = raw.toLowerCase();
  let bestApp: KnownMobileApp | null = null;
  let bestAliasLen = 0;

  for (const app of KNOWN_MOBILE_APPS) {
    for (const alias of app.aliases) {
      const aliasLower = alias.toLowerCase();
      const hasNonAscii = /[^\x00-\x7F]/.test(aliasLower);
      let matched = false;
      if (hasNonAscii) {
        matched = raw.includes(alias) || lower.includes(aliasLower);
      } else {
        const escaped = aliasLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        matched = new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
      }
      if (matched && aliasLower.length > bestAliasLen) {
        bestApp = app;
        bestAliasLen = aliasLower.length;
      }
    }
  }
  return bestApp;
}

export function parseMobileAssistantIntent(
  rawInput: string,
  savedContacts: QuickContact[] = []
): PendingMobileAction | null {
  const text = (rawInput || '')
    .trim()
    .replace(/^(?:hey\s+|ok\s+|okay\s+|please\s+|suno\s+)?(?:urfi|عرفی)[,،:\s]+/i, '')
    .replace(/[.,!؟۔"']+$/g, '')
    .trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  const rawPhone = extractPhoneCandidate(text);

  // 1. Read Notifications intent
  if (
    /\b(read|check|show|parho|padho|batao|sunao)\b.*\b(notifications?|notifs?|alerts?)\b/i.test(lower) ||
    /\b(notifications?|نوٹیفکیشن)\s*(parho|padho|batao|check|read|dikhao|پڑھو|بتاؤ)\b/i.test(text)
  ) {
    return {
      id: `act-${Date.now()}`,
      type: 'read_notifications',
      originalQuery: text,
      permissionRequired: 'notifications_read',
      createdAt: Date.now(),
    };
  }

  // 2. WhatsApp message intent (Urdu script + Roman Urdu + English)
  const isWhatsApp =
    /\b(whatsapp|watsapp|whatsap)\b/i.test(lower) ||
    /واٹس\s*ایپ/.test(text);

  if (isWhatsApp) {
    const isJustOpenApp =
      /^(?:please\s+|urfi\s+|mera\s+|my\s+)?(?:open|launch|start|kholo|khol\s*do|khol\s*dein|chalao|chala\s*do)\s+(?:my\s+)?(?:whatsapp|watsapp|whatsap)(?:\s+business)?(?:\s+app)?(?:\s+kholo|\s+karo|\s+khol\s*do)?$/i.test(text) ||
      /^(?:please\s+|urfi\s+)?(?:whatsapp|watsapp|whatsap)(?:\s+business)?(?:\s+app)?\s+(?:kholo|khol\s*do|khol\s*dein|open\s*karo|open\s*kar\s*do|chalao|chala\s*do)$/i.test(text) ||
      /^(?:پلیز\s+|عرفی\s+)?واٹس\s*ایپ(?:\s+بزنس)?(?:\s+ایپ)?\s*(?:کھولو|کھول\s*دو|کھول\s*دیں|اوپن\s*کرو|چلاؤ|شروع\s*کرو)$/.test(text);

    if (!isJustOpenApp) {
      let recipientName = '';
      let messageBody = '';

      // Urdu Pattern A: "واٹس ایپ پر علی کو میسج بھیجو کہ ..."
      const urduPatternA = text.match(
        /واٹس\s*ایپ\s*(?:پر|پہ|میں)?\s*([^،:\n]+?)\s+کو\s+(?:میسج|پیغام|سلام)?\s*(?:بھیجو|بھیج\s*دو|بھیج\s*دیں|سینڈ\s*کرو|لکھو)?(?:\s*(?:کہ|:|-)\s*(.+))?$/
      );
      // Urdu Pattern B: "علی کو واٹس ایپ پر میسج بھیجو کہ ..."
      const urduPatternB = text.match(
        /^([^،:\n]+?)\s+کو\s+واٹس\s*ایپ\s*(?:پر|پہ)?\s*(?:میسج|پیغام)?\s*(?:بھیجو|بھیج\s*دو|بھیج\s*دیں|کرو|کر\s*دو)?(?:\s*(?:کہ|:|-)\s*(.+))?$/
      );
      // Roman Urdu Pattern A: "WhatsApp par Ali ko message bhejo ke ..."
      const romanUrduPattern = text.match(
        /(?:whatsapp|watsapp|whatsap)\s+(?:par|pe|per|mein|me)?\s*([^,:\n]+?)\s+ko\s+(?:message|msg|text|salam)?\s*(?:bhejo|bhej\s*do|bhej\s*dein|send\s*karo|send\s*kar\s*do|karo|kar\s*do|likho|likh\s*do)(?:\s+(?:ke|ki|that|:|-)\s*(.+))?$/i
      );
      // Roman Urdu Pattern B: "Ali ko WhatsApp par message bhejo ke ..."
      const romanUrduAlt = text.match(
        /^([^,:\n]+?)\s+ko\s+(?:whatsapp|watsapp|whatsap)\s+(?:par|pe|per)?\s*(?:message|msg|text)?\s*(?:bhejo|bhej\s*do|bhej\s*dein|send\s*karo|send\s*kar\s*do|karo|kar\s*do|likho|likh\s*do)(?:\s+(?:ke|ki|that|:|-)\s*(.+))?$/i
      );
      // English Pattern A: "Message Ali on WhatsApp saying ..."
      const englishMessageOnPattern = text.match(
        /^(?:send\s+(?:a\s+)?)?(?:message|msg|text)\s+(?:to\s+)?([^,:\n]+?)\s+on\s+(?:whatsapp|watsapp|whatsap)(?:\s+(?:saying|that|:|-)\s*(.+))?$/i
      );
      // English Pattern B: "Send WhatsApp message to Ali saying ..." / "WhatsApp Ali saying ..."
      const englishPattern = text.match(
        /(?:send\s+(?:a\s+)?)?(?:whatsapp|watsapp|whatsap)\s+(?:message|msg|text)?\s*(?:to)?\s+([^,:\n]+?)(?:\s+(?:saying|that|:|-)\s*(.+))?$/i
      );

      if (urduPatternA) {
        recipientName = cleanRecipientToken(urduPatternA[1] || '');
        messageBody = (urduPatternA[2] || '').trim();
      } else if (urduPatternB) {
        recipientName = cleanRecipientToken(urduPatternB[1] || '');
        messageBody = (urduPatternB[2] || '').trim();
      } else if (romanUrduPattern) {
        recipientName = cleanRecipientToken(romanUrduPattern[1] || '');
        messageBody = (romanUrduPattern[2] || '').trim();
      } else if (romanUrduAlt) {
        recipientName = cleanRecipientToken(romanUrduAlt[1] || '');
        messageBody = (romanUrduAlt[2] || '').trim();
      } else if (englishMessageOnPattern) {
        recipientName = cleanRecipientToken(englishMessageOnPattern[1] || '');
        messageBody = (englishMessageOnPattern[2] || '').trim();
      } else if (englishPattern) {
        recipientName = cleanRecipientToken(englishPattern[1] || '');
        messageBody = (englishPattern[2] || '').trim();
      }

      if (recipientName) {
        recipientName = recipientName
          .replace(/\b(message|msg|text|bhejo|send|karo|kar\s*do)\b/gi, '')
          .replace(/(?:میسج|پیغام|بھیجو|بھیج دو|کرو)/g, '')
          .trim();
      }

      const matched = recipientName
        ? matchQuickContacts(recipientName, savedContacts)
        : rawPhone
        ? matchQuickContacts(rawPhone, savedContacts)
        : [];

      const bestMatch = matched[0];
      return {
        id: `act-${Date.now()}`,
        type: 'whatsapp',
        originalQuery: text,
        recipientName: bestMatch?.name || recipientName || (rawPhone ? rawPhone : ''),
        phoneNumber: bestMatch?.phone || rawPhone || '',
        messageBody,
        matchedContacts: matched,
        permissionRequired: 'contacts',
        createdAt: Date.now(),
      };
    }
  }

  // 3. Phone Call intent (English, Roman Urdu, and Pakistani Urdu script)
  const urduCallSuffix = text.match(
    /^(.+?)\s+(?:کو|سے)\s+(?:کال|فون|بات)\s*(?:کرو|کر\s*دو|کر\s*دیں|لگاؤ|لگا\s*دو|ملاؤ|ملا\s*دو|ملا\s*دیں|کرواؤ)$/
  );
  const urduCallPrefix = text.match(
    /^(?:کال|فون)\s*(?:کرو|لگاؤ|ملاؤ)\s+(.+?)(?:\s+کو)?$/
  );
  const romanTalkMatch = text.match(
    /^(.+?)\s+se\s+baat\s+(?:karwao|karwa\s*do|karwa\s*dein)$/i
  );
  const isCallIntent =
    Boolean(urduCallSuffix || urduCallPrefix || romanTalkMatch) ||
    /^(?:call|dial|phone|ring)\s+(.+)$/i.test(text) ||
    /^(.+?)\s+ko\s+(?:call|phone|fone)\s+(?:karo|kar\s*do|kar\s*dein|lagao|laga\s*do|mila\s*do|mila\s*dein|milao)$/i.test(text) ||
    /^(?:call|phone)\s+(?:karo|lagao|laga\s*do|mila\s*do)\s+(.+)$/i.test(text);

  if (isCallIntent && !/\b(voice\s*call|live\s*call|urfi)\b/i.test(lower)) {
    let recipientName = '';
    const m1 = text.match(/^(?:call|dial|phone|ring)\s+(.+)$/i);
    const m2 = text.match(
      /^(.+?)\s+ko\s+(?:call|phone|fone)\s+(?:karo|kar\s*do|kar\s*dein|lagao|laga\s*do|mila\s*do|mila\s*dein|milao)$/i
    );
    const m3 = text.match(/^(?:call|phone)\s+(?:karo|lagao|laga\s*do|mila\s*do)\s+(.+)$/i);

    recipientName = cleanRecipientToken(
      (
        urduCallSuffix?.[1] ||
        urduCallPrefix?.[1] ||
        romanTalkMatch?.[1] ||
        m2?.[1] ||
        m3?.[1] ||
        m1?.[1] ||
        ''
      ).trim()
    );
    const matched = recipientName
      ? matchQuickContacts(recipientName, savedContacts)
      : rawPhone
      ? matchQuickContacts(rawPhone, savedContacts)
      : [];

    const bestMatch = matched[0];
    return {
      id: `act-${Date.now()}`,
      type: 'call',
      originalQuery: text,
      recipientName: bestMatch?.name || recipientName,
      phoneNumber: bestMatch?.phone || rawPhone || '',
      matchedContacts: matched,
      permissionRequired: 'phone_calls',
      createdAt: Date.now(),
    };
  }

  // 4. Flashlight intent (Urdu + Roman Urdu + English)
  if (
    /\b(flashlight|flash\s*light|torch|torchlight)\b/i.test(lower) ||
    /(ٹارچ|فلیش\s*لائٹ)/.test(text)
  ) {
    const wantsOff =
      /\b(off|band|close|stop|disable|bujhao|bujha\s*do)\b/i.test(lower) ||
      /(بند|آف)/.test(text);
    const wantsOn =
      /\b(on|chalu|chalao|jalao|jala\s*do|enable|start|open|kholo)\b/i.test(lower) ||
      /(آن|جلاؤ|چلاؤ|کھولو)/.test(text);
    return {
      id: `act-${Date.now()}`,
      type: 'flashlight',
      originalQuery: text,
      flashlightEnabled: wantsOff ? false : wantsOn ? true : true,
      permissionRequired: 'app_launcher',
      createdAt: Date.now(),
    };
  }

  // 5. Volume control intent (skip pure "volume settings" which maps to device_setting)
  const isVolumeSettingOnly = /\bsettings?\b/i.test(lower);
  if (
    !isVolumeSettingOnly &&
    (/\b(volume|awaz|aawaz|sound\s*level|media\s*volume|ring\s*volume)\b/i.test(lower) ||
      /(آواز|والیوم)/.test(text))
  ) {
    const pctMatch = lower.match(/\b(\d{1,3})\s*%?/);
    const parsedPct = pctMatch ? Math.max(0, Math.min(100, parseInt(pctMatch[1], 10))) : undefined;
    const isMute = /\b(mute|silent|khamosh|zero|chup)\b/i.test(lower) || /(میوٹ|خاموش)/.test(text);
    const isUp =
      /\b(up|increase|high|raise|barhao|badhao|tez|zyada|full|max)\b/i.test(lower) ||
      /(بڑھاؤ|تیز|زیادہ)/.test(text);
    const isDown =
      /\b(down|decrease|low|lower|kam|ahista|halka|slow)\b/i.test(lower) ||
      /(کم|آہستہ|ہلکی)/.test(text);

    const stream: PendingMobileAction['volumeStream'] = /\b(ring|ringtone|ghanti)\b/i.test(lower)
      ? 'ring'
      : /\b(alarm)\b/i.test(lower)
      ? 'alarm'
      : /\b(call|voice)\b/i.test(lower)
      ? 'call'
      : 'media';

    if (parsedPct !== undefined || isMute || isUp || isDown) {
      return {
        id: `act-${Date.now()}`,
        type: 'volume',
        originalQuery: text,
        volumeStream: stream,
        volumePercent: isMute ? 0 : parsedPct,
        volumeDirection: isMute ? 'mute' : isUp ? 'up' : isDown ? 'down' : undefined,
        permissionRequired: 'app_launcher',
        createdAt: Date.now(),
      };
    }
  }

  // 6. Google Maps & Navigation intent (skip plain "Google Maps kholo" so it launches the app directly)
  const isJustOpenMapsApp =
    /^(?:please\s+|urfi\s+)?(?:open|launch|start|kholo|khol\s*do|khol\s*dein|chalao)\s+(?:my\s+)?(?:google\s*)?maps?(?:\s+app)?$/i.test(text) ||
    /^(?:please\s+|urfi\s+)?(?:google\s*)?maps?(?:\s+app)?\s+(?:kholo|khol\s*do|khol\s*dein|open\s*karo|open\s*kar\s*do|chalao|chala\s*do)$/i.test(text) ||
    /^(?:پلیز\s+|عرفی\s+)?(?:گوگل\s*)?میپس(?:\s+ایپ)?\s*(?:کھولو|کھول\s*دو|کھول\s*دیں|اوپن\s*کرو|چلاؤ)$/.test(text);

  const isMapsIntent =
    !isJustOpenMapsApp &&
    (/\b(maps\s+par|navigate\s+to|directions?\s+to|route\s+to)\b/i.test(lower) ||
      /\b(.+?)\s+(?:ka|ki|ke)\s+(?:rasta|raasta|location|directions?)\s+(?:dikhao|batao|lagao|kholo)\b/i.test(lower) ||
      /(راستہ\s*بتاؤ|راستہ\s*دکھاؤ|نیویگیشن)/.test(text));

  if (isMapsIntent) {
    let destination = '';
    const navMatch = text.match(/\b(?:navigate\s+to|directions?\s+to|route\s+to|take\s+me\s+to)\s+(.+)$/i);
    const urduRouteMatch = text.match(/^(.+?)\s+(?:ka|ki|ke)\s+(?:rasta|raasta|location|directions?)\s+(?:dikhao|batao|lagao|kholo)/i);
    const mapsParMatch = text.match(/\b(?:google\s*)?maps\s+(?:par|pe|per|mein|for|search)?\s*(.+?)(?:\s+(?:dikhao|search\s*karo|kholo))?$/i);
    if (navMatch?.[1]) destination = navMatch[1].trim();
    else if (urduRouteMatch?.[1]) destination = urduRouteMatch[1].trim();
    else if (mapsParMatch?.[1] && !/^(kholo|open|launch|start)$/i.test(mapsParMatch[1].trim())) {
      destination = mapsParMatch[1].trim();
    }

    return {
      id: `act-${Date.now()}`,
      type: 'maps_navigation',
      originalQuery: text,
      mapsDestination: destination,
      mapsMode: destination ? 'navigate' : 'search',
      permissionRequired: 'app_launcher',
      createdAt: Date.now(),
    };
  }

  // 7. Device Settings intent (English, Roman Urdu, and Pakistani Urdu script)
  const hasSettingsVerb =
    /\b(open|show|change|toggle|kholo|khol\s*do|chalao|karo|on\s*karo|off\s*karo|settings?)\b/i.test(lower) ||
    /(کھولو|کھول\s*دو|اوپن\s*کرو|آن\s*کرو|بند\s*کرو|آف\s*کرو|چلاؤ|سیٹنگ|سیٹنگز)/.test(text);
  if (hasSettingsVerb) {
    let settingKey: PendingMobileAction['settingKey'] | null = null;
    if (/\b(wi-?fi|wifi|internet\s*settings)\b/i.test(lower) || /(وائی\s*فائی|انٹرنیٹ\s*سیٹنگ)/.test(text)) settingKey = 'wifi';
    else if (/\b(bluetooth)\b/i.test(lower) || /(بلوٹوتھ)/.test(text)) settingKey = 'bluetooth';
    else if (/\b(accessibility)\b/i.test(lower) || /(ایکسیسیبلٹی)/.test(text)) settingKey = 'accessibility';
    else if (
      (/\b(sound|volume|ringtone)\b/i.test(lower) && /\bsettings?\b/i.test(lower)) ||
      /(آواز|ساؤنڈ|والیوم)\s*سیٹنگ/.test(text)
    ) settingKey = 'sound';
    else if (
      (/\b(display|brightness|screen)\b/i.test(lower) && /\bsettings?\b/i.test(lower)) ||
      /(برائٹنس|ڈسپلے|اسکرین)\s*سیٹنگ/.test(text)
    ) settingKey = 'display';
    else if (
      (/\b(battery)\b/i.test(lower) && /\bsettings?\b/i.test(lower)) ||
      /بیٹری\s*سیٹنگ/.test(text)
    ) settingKey = 'battery';
    else if (/\b(notification\s*access|listener)\b/i.test(lower) || /نوٹیفکیشن\s*(ایکسس|رسائی)/.test(text)) settingKey = 'notification_access';
    else if (
      /\b(phone\s*settings|device\s*settings|mobile\s*settings)\b/i.test(lower) ||
      /(فون|موبائل|ڈیوائس)\s*سیٹنگ/.test(text)
    ) settingKey = 'general';

    if (settingKey) {
      return {
        id: `act-${Date.now()}`,
        type: 'device_setting',
        originalQuery: text,
        settingKey,
        permissionRequired: 'app_launcher',
        createdAt: Date.now(),
      };
    }
  }

  // 8. Open Installed App intent (Pakistani Urdu, Roman Urdu, English — known + arbitrary installed apps)
  const openPrefixMatch = text.match(
    /^(?:please\s+|urfi\s+|mera\s+|meri\s+)?(?:open|launch|start|kholo|khol\s*do|khol\s*dein|chalao|chala\s*do|chala\s*dein)\s+(.+?)(?:\s+app|\s+kholo|\s+karo)?$/i
  );
  const openSuffixMatch = text.match(
    /^(?:please\s+|urfi\s+|mera\s+|meri\s+)?(.+?)(?:\s+app)?\s+(?:kholo|khol\s*do|khol\s*dein|open\s*karo|open\s*kar\s*do|chalao|chala\s*do|chala\s*dein|on\s*karo|on\s*kar\s*do|laga\s*do|launch\s*karo|start\s*karo)$/i
  );
  const urduOpenSuffixMatch = text.match(
    /^(?:پلیز\s+|عرفی\s+)?(.+?)(?:\s+ایپ)?\s+(?:کھولو|کھول\s*دو|کھول\s*دیں|اوپن\s*کرو|اوپن\s*کر\s*دو|چلاؤ|چلا\s*دو|چلا\s*دیں|شروع\s*کرو|لگاؤ|لگا\s*دو)$/
  );
  const urduOpenPrefixMatch = text.match(
    /^(?:پلیز\s+|عرفی\s+)?(?:کھولو|اوپن\s*کرو|چلاؤ)\s+(.+?)(?:\s+ایپ)?$/
  );
  const hasOpenAppVerb = Boolean(
    openPrefixMatch || openSuffixMatch || urduOpenSuffixMatch || urduOpenPrefixMatch
  );
  if (hasOpenAppVerb) {
    const matchedApp = findKnownAppFromText(text);
    if (matchedApp) {
      return {
        id: `act-${Date.now()}`,
        type: 'open_app',
        originalQuery: text,
        targetAppId: matchedApp.id,
        targetAppLabel: matchedApp.label,
        targetPackageName: matchedApp.androidPackage,
        permissionRequired: 'app_launcher',
        createdAt: Date.now(),
      };
    }

    const extractedApp = (
      openPrefixMatch?.[1] ||
      openSuffixMatch?.[1] ||
      urduOpenSuffixMatch?.[1] ||
      urduOpenPrefixMatch?.[1] ||
      ''
    )
      .replace(/\b(the|my|mera|meri|app|application|google\s*drive)\b/gi, '')
      .replace(/(ایپ|میرا|میری)/g, '')
      .trim();

    if (
      extractedApp &&
      extractedApp.length >= 2 &&
      extractedApp.length <= 36 &&
      !/\b(chat|history|settings|notes|tasks|reminders|alarm|google\s*drive|live)\b/i.test(extractedApp)
    ) {
      return {
        id: `act-${Date.now()}`,
        type: 'open_app',
        originalQuery: text,
        targetAppId: 'custom',
        targetAppLabel: extractedApp,
        permissionRequired: 'app_launcher',
        createdAt: Date.now(),
      };
    }
  }

  return null;
}

export type WhatsAppVoiceDecision = 'confirm' | 'cancel' | 'edit' | 'unknown';

export function parseWhatsAppConfirmationReply(rawText: string): WhatsAppVoiceDecision {
  const text = (rawText || '').trim().toLowerCase();
  if (!text) return 'unknown';

  // Cancel patterns first so "nahi bhejna" isn't confused with "bhejna"
  if (
    /\b(cancel|stop|no|nope|nahi|nahin|mat|rehne\s*do|band\s*karo|abort|ruko)\b/i.test(text) ||
    /(منسوخ|نہیں|مت بھیجو|رہنے دو|بند کرو|کینسل)/.test(rawText)
  ) {
    return 'cancel';
  }

  if (
    /\b(edit|change|badlo|modify|dubara|phir\s*likho)\b/i.test(text) ||
    /(بدلو|تبدیل|ایڈٹ|دوبارہ لکھو)/.test(rawText)
  ) {
    return 'edit';
  }

  if (
    /\b(yes|yeah|yep|confirm|send|send\s*it|haan|han|ji|jee|bilkul|bhej\s*do|bhej\s*dein|theek\s*hai|ok|okay|done|kar\s*do)\b/i.test(
      text
    ) ||
    /(ہاں|جی ہاں|بھیج دو|بھیج دیں|ٹھیک ہے|کنفرم|اوکے|یس)/.test(rawText)
  ) {
    return 'confirm';
  }

  return 'unknown';
}

export function buildWhatsAppPromptCopy(lang: UserLanguage) {
  const isUrdu = lang === 'ur';
  const isEn = lang === 'en';

  return {
    askMessage: (name: string) =>
      isUrdu
        ? `${name} کانٹیکٹ مل گیا ہے۔ آپ انہیں واٹس ایپ پر کیا میسج بھیجنا چاہتے ہیں؟`
        : isEn
        ? `I found ${name} in your contacts. What WhatsApp message would you like to send?`
        : `Ji, ${name} contacts mein mil gaye hain. Aap unhe WhatsApp par kya message bhejna chahte hain?`,

    askContactDisambiguate: (names: string[]) =>
      isUrdu
        ? `مجھے ایک سے زیادہ کانٹیکٹس ملے ہیں: ${names.join('، ')}۔ آپ کس کو میسج بھیجنا چاہتے ہیں؟`
        : isEn
        ? `I found multiple matching contacts: ${names.join(', ')}. Which one would you like to message?`
        : `Mujhe ek se zyada contacts mile hain: ${names.join(', ')}. Aap in mein se kis ko message bhejna chahte hain?`,

    askContactPicker: (queriedName: string) =>
      isUrdu
        ? `${queriedName || 'یہ نام'} محفوظ کانٹیکٹس میں نہیں ملا۔ براہِ کرم اسکرین پر موجود Android Contacts Picker سے کانٹیکٹ منتخب کریں۔`
        : isEn
        ? `I couldn't find ${queriedName || 'that contact'} in your contacts. Please pick the contact from the Android Contacts Picker on screen.`
        : `${queriedName || 'Yeh contact'} saved contacts mein nahi mila. Screen par Android Contacts Picker button se contact select karein ya number batayein.`,

    askConfirmation: (name: string, msg: string) =>
      isUrdu
        ? `میں ${name} کو واٹس ایپ پر یہ میسج بھیجنے والی ہوں: "${msg}"۔ کیا آپ تصدیق کرتے ہیں؟ بھیجنے کے لیے "ہاں" یا منسوخ کرنے کے لیے "کینسل" بولیں۔`
        : isEn
        ? `Ready to send this WhatsApp message to ${name}: "${msg}". Should I proceed? Say Confirm to send or Cancel to stop.`
        : `Main ${name} ko WhatsApp par yeh message bhejne ke liye tayyar hoon: "${msg}". Kya aap confirm karte hain? Bhejne ke liye "Confirm" ya "Haan" bolein, ya "Cancel" bolein.`,

    askEditMessage: (name: string) =>
      isUrdu
        ? `ٹھیک ہے، آپ ${name} کے لیے نیا میسج بولیں۔`
        : isEn
        ? `Okay, what new message should I prepare for ${name}?`
        : `Theek hai, aap ${name} ke liye naya message bolein.`,

    cancelled: () =>
      isUrdu
        ? 'ٹھیک ہے، واٹس ایپ میسج منسوخ کر دیا گیا ہے۔'
        : isEn
        ? 'Okay, the WhatsApp message has been cancelled.'
        : 'Theek hai, WhatsApp message cancel kar diya gaya hai.',

    sentCloudApi: (name: string, msgId?: string) =>
      isUrdu
        ? `${name} کو واٹس ایپ بزنس کلاؤڈ API کے ذریعے میسج بھیج دیا گیا ہے اور Meta سرور نے رسید (${msgId || 'verified'}) کی تصدیق کر دی ہے۔`
        : isEn
        ? `Your WhatsApp message to ${name} was accepted by WhatsApp Business Cloud API${msgId ? ` (Receipt ID: ${msgId})` : ''}.`
        : `Ji bilkul! ${name} ko WhatsApp Business Cloud API se message send ho gaya aur Meta receipt verify ho gayi hai${msgId ? ` (ID: ${msgId})` : ''}.`,

    cloudApiDeliveryUpdated: (name: string, status: string, detail?: string) =>
      isUrdu
        ? `${name} کے واٹس ایپ میسج کی تصدیق: ${status}${detail ? ` (${detail})` : ''}`
        : isEn
        ? `WhatsApp Cloud API delivery status for ${name}: ${status}${detail ? ` (${detail})` : ''}.`
        : `${name} ke WhatsApp Cloud API message ki tasdeeq: ${status}${detail ? ` (${detail})` : ''}.`,

    openedStandardWhatsApp: (name: string) =>
      isUrdu
        ? `${name} کے لیے واٹس ایپ میسج تیار کر کے کھول دیا گیا ہے۔ اسٹینڈرڈ واٹس ایپ میں براہِ کرم خود Send بٹن دبائیں۔`
        : isEn
        ? `I've opened WhatsApp with your message prepared for ${name}. Because this uses standard WhatsApp, please tap Send inside WhatsApp to deliver it.`
        : `Maine ${name} ke liye WhatsApp message ke sath open kar diya hai. Standard WhatsApp mein message bhejne ke liye aapko app ke andar Send button khud tap karna hoga.`,

    sendFailed: (reason: string) =>
      isUrdu
        ? `معذرت، واٹس ایپ میسج نہیں بھیجا جا سکا: ${reason}`
        : isEn
        ? `Sorry, I couldn't send or open the WhatsApp message: ${reason}`
        : `Maaf kijiye, WhatsApp message action mukammal nahi ho saka: ${reason}`,
  };
}

