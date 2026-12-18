import { PermissionConsentMap, PermissionKey, PermissionRuntimeStatus } from '../types';
import {
  getStoredPermissionConsents,
  saveStoredPermissionConsents,
} from './storage';
import {
  checkContactsPermissionNative,
  getNotificationAccessStatusNative,
  isNativeAndroidApk,
  requestContactsPermissionNative,
} from './androidBridgeService';

export interface PermissionDescriptor {
  key: PermissionKey;
  title: string;
  shortLabel: string;
  rationale: string;
  androidPermission?: string;
  requiresApkForFullAccess?: boolean;
}

export const PERMISSION_CATALOG: PermissionDescriptor[] = [
  {
    key: 'microphone',
    title: 'Microphone Access',
    shortLabel: 'Microphone',
    rationale:
      'Live voice baat-cheet, speech-to-text dictation, aur opt-in "Hey Urfi" wake-word sunne ke liye zaroori hai. Bina aap ki marzi ke mic kabhi on nahi hota.',
    androidPermission: 'android.permission.RECORD_AUDIO',
  },
  {
    key: 'contacts',
    title: 'Contacts Search & Directory',
    shortLabel: 'Contacts',
    rationale:
      'Jab aap "WhatsApp par Ali ko message bhejo" ya "Call Ammi" kehti hain to sirf tab sahi contact number dhoondhne ke liye use hota hai.',
    androidPermission: 'android.permission.READ_CONTACTS',
  },
  {
    key: 'phone_calls',
    title: 'Phone Dialer & Calls',
    shortLabel: 'Phone Calls',
    rationale:
      'Voice ya chat se phone call start karne se pehle confirmation ke baad dialer kholne ke liye use hota hai.',
    androidPermission: 'ACTION_DIAL Intent',
  },
  {
    key: 'app_launcher',
    title: 'Open Installed Apps & Settings',
    shortLabel: 'App Launcher',
    rationale:
      'WhatsApp, YouTube, Maps ya device settings shortcuts aap ki ijazat se open karne ke liye use hota hai.',
    androidPermission: 'Android <queries> Package Intents',
  },
  {
    key: 'notifications_post',
    title: 'Alarms & Reminder Alerts',
    shortLabel: 'Alarm Alerts',
    rationale:
      'Waqt par alarms aur zaroori reminders ki notification dikhane ke liye use hota hai.',
    androidPermission: 'android.permission.POST_NOTIFICATIONS',
  },
  {
    key: 'notifications_read',
    title: 'Read Device Notifications',
    shortLabel: 'Read Notifications',
    rationale:
      'Sirf aap ke poochne par aayi hui Android notifications ka khulasa parhne ke liye. Web browser iski ijazat nahi deta; Android APK mein Notification Access on karna hota hai.',
    androidPermission: 'BIND_NOTIFICATION_LISTENER_SERVICE',
    requiresApkForFullAccess: true,
  },
];

export function getPermissionDescriptor(key: PermissionKey): PermissionDescriptor {
  return PERMISSION_CATALOG.find((item) => item.key === key) || PERMISSION_CATALOG[0];
}

export function getPermissionConsents(): PermissionConsentMap {
  return getStoredPermissionConsents();
}

export function setPermissionConsent(key: PermissionKey, granted: boolean): PermissionConsentMap {
  const current = getStoredPermissionConsents();
  const next = { ...current, [key]: granted };
  saveStoredPermissionConsents(next);
  return next;
}

export async function queryMicrophonePermissionStatus(): Promise<PermissionRuntimeStatus> {
  if (typeof navigator === 'undefined') return 'unsupported';
  try {
    if (navigator.permissions?.query) {
      const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      if (result.state === 'granted') return 'granted';
      if (result.state === 'denied') return 'denied';
      return 'prompt';
    }
  } catch {
    // Fallback below
  }
  return navigator.mediaDevices?.getUserMedia ? 'prompt' : 'unsupported';
}

export async function requestMicrophonePermission(): Promise<{
  granted: boolean;
  status: PermissionRuntimeStatus;
  message: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      granted: false,
      status: 'unsupported',
      message: 'Is device/browser par microphone API available nahi hai.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    setPermissionConsent('microphone', true);
    return {
      granted: true,
      status: 'granted',
      message: 'Microphone permission mil gayi hai.',
    };
  } catch (err: any) {
    const name = String(err?.name || '');
    const denied = name === 'NotAllowedError' || name === 'PermissionDeniedError';
    setPermissionConsent('microphone', false);
    return {
      granted: false,
      status: denied ? 'denied' : 'prompt',
      message: denied
        ? 'Microphone permission deny ki gayi hai. Browser ya Android App Settings se Mic allow karein.'
        : 'Microphone access hasil nahi ho saka. Dobara koshish karein.',
    };
  }
}

export async function requestNotificationPostPermission(): Promise<{
  granted: boolean;
  status: PermissionRuntimeStatus;
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      status: 'unsupported',
      message: 'Is browser mein Notification API available nahi hai.',
    };
  }
  try {
    const perm = await Notification.requestPermission();
    const granted = perm === 'granted';
    setPermissionConsent('notifications_post', granted);
    return {
      granted,
      status: granted ? 'granted' : perm === 'denied' ? 'denied' : 'prompt',
      message: granted
        ? 'Alarm aur reminder notifications allow ho gayi hain.'
        : 'Notifications allow nahi ki gayin.',
    };
  } catch {
    return {
      granted: false,
      status: 'prompt',
      message: 'Notification permission request mukammal nahi ho saki.',
    };
  }
}

export async function getAllPermissionStatuses(): Promise<Record<PermissionKey, PermissionRuntimeStatus>> {
  const consents = getStoredPermissionConsents();
  const micStatus = await queryMicrophonePermissionStatus();

  let notifPostStatus: PermissionRuntimeStatus = 'unsupported';
  if (typeof window !== 'undefined' && 'Notification' in window) {
    notifPostStatus =
      Notification.permission === 'granted'
        ? 'granted'
        : Notification.permission === 'denied'
        ? 'denied'
        : 'prompt';
  }

  let contactsStatus: PermissionRuntimeStatus = consents.contacts ? 'granted' : 'prompt';
  let notifReadStatus: PermissionRuntimeStatus = 'apk-required';
  if (isNativeAndroidApk()) {
    const [nativeContacts, nativeNotifStatus] = await Promise.all([
      checkContactsPermissionNative(),
      getNotificationAccessStatusNative(),
    ]);
    contactsStatus =
      nativeContacts.granted && consents.contacts
        ? 'granted'
        : nativeContacts.state === 'denied'
        ? 'denied'
        : 'prompt';
    notifReadStatus = nativeNotifStatus.enabled && consents.notifications_read ? 'granted' : 'prompt';
  }

  return {
    microphone: micStatus,
    contacts: contactsStatus,
    phone_calls: consents.phone_calls ? 'granted' : 'prompt',
    app_launcher: consents.app_launcher ? 'granted' : 'prompt',
    notifications_post: notifPostStatus,
    notifications_read: notifReadStatus,
  };
}

export async function requestPermissionByKey(key: PermissionKey): Promise<{
  granted: boolean;
  status: PermissionRuntimeStatus;
  message: string;
}> {
  if (key === 'microphone') {
    return requestMicrophonePermission();
  }
  if (key === 'notifications_post') {
    return requestNotificationPostPermission();
  }
  if (key === 'contacts') {
    if (isNativeAndroidApk()) {
      const nativeRes = await requestContactsPermissionNative();
      setPermissionConsent('contacts', nativeRes.granted);
      if (nativeRes.granted) {
        return {
          granted: true,
          status: 'granted',
          message: 'Android Contacts permission mil gayi hai — ab URFI naam se contacts dhoondh sakti hai.',
        };
      }
      return {
        granted: false,
        status: nativeRes.state === 'denied' ? 'denied' : 'prompt',
        message:
          nativeRes.state === 'denied'
            ? 'Contacts permission Android Settings se block hai. App Settings khol kar Contacts allow karein, ya Android Contact Picker se ek contact select karein.'
            : 'Contacts permission allow nahi ki gayi.',
      };
    }
    setPermissionConsent('contacts', true);
    return {
      granted: true,
      status: 'granted',
      message: 'Contacts consent enable ho gayi hai. Web par Quick Contacts ya Contact Picker use kar sakti hain.',
    };
  }
  if (key === 'notifications_read') {
    if (!isNativeAndroidApk()) {
      return {
        granted: false,
        status: 'apk-required',
        message:
          'Web browser privacy ki wajah se OS notifications nahi parh sakta. Android APK install karke Notification Access enable karein.',
      };
    }
    const nativeStatus = await getNotificationAccessStatusNative();
    if (nativeStatus.enabled) {
      setPermissionConsent('notifications_read', true);
      return {
        granted: true,
        status: 'granted',
        message: 'Android Notification Listener active hai aur URFI ko ijazat mil gayi hai.',
      };
    }
    return {
      granted: false,
      status: 'prompt',
      message: 'Android Settings > Notification Access mein URFI AI ko on karein.',
    };
  }

  setPermissionConsent(key, true);
  return {
    granted: true,
    status: 'granted',
    message: `${getPermissionDescriptor(key).shortLabel} permission allow ho gayi hai.`,
  };
}
