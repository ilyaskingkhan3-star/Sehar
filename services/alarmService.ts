import { Alarm, Reminder } from '../types';

export interface ParsedReminderIntent {
  isReminderIntent: boolean;
  reminder?: {
    title: string;
    date: string;
    time: string;
  };
  missingTime?: boolean;
}

export interface ParsedAlarmIntent {
  isAlarmIntent: boolean;
  alarm?: {
    time: string; // HH:mm
    date: string; // YYYY-MM-DD
    triggerAt: number;
    label: string;
  };
  missingTime?: boolean;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function toLocalDateString(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function toTime24String(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatAlarmTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad2(h12)}:${pad2(m)} ${period}`;
}

export function formatAlarmDateLabel(dateStr: string, now: Date = new Date()): string {
  const todayStr = toLocalDateString(now);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = toLocalDateString(tomorrow);

  if (dateStr === todayStr) return 'Today';
  if (dateStr === tomorrowStr) return 'Tomorrow';

  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const parsed = new Date(y, m - 1, d);
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatTimeRemaining(triggerAt: number, nowMs: number = Date.now()): string {
  const diffMs = triggerAt - nowMs;
  if (diffMs <= 0) return 'Due now';

  const totalSec = Math.ceil(diffMs / 1000);
  if (totalSec < 60) return `in ${totalSec}s`;

  const totalMin = Math.ceil(diffMs / 60000);
  if (totalMin < 60) return `in ${totalMin}m`;

  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours < 24) {
    return mins > 0 ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  }

  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `in ${days}d ${remHours}h` : `in ${days}d`;
}

export function createAlarmFromDate(targetDate: Date, label: string = 'Alarm'): Alarm {
  const time = toTime24String(targetDate);
  const date = toLocalDateString(targetDate);
  return {
    id: `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: label.trim() || 'Alarm',
    time,
    date,
    triggerAt: targetDate.getTime(),
    enabled: true,
    triggered: false,
    createdAt: Date.now(),
  };
}

export function createAlarmFromTime(
  time24: string,
  dateStr?: string,
  label: string = 'Alarm',
  now: Date = new Date()
): Alarm {
  const [hStr, mStr] = time24.split(':');
  const hours = Math.min(23, Math.max(0, Number(hStr) || 0));
  const minutes = Math.min(59, Math.max(0, Number(mStr) || 0));

  let target: Date;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    target = new Date(y, m - 1, d, hours, minutes, 0, 0);
  } else {
    target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
    if (target.getTime() <= now.getTime()) {
      target.setDate(target.getDate() + 1);
    }
  }

  return createAlarmFromDate(target, label);
}

export function createAlarmFromRelativeMinutes(
  minutes: number,
  label: string = 'Alarm',
  now: Date = new Date()
): Alarm {
  const target = new Date(now.getTime() + Math.max(0.1, minutes) * 60 * 1000);
  return createAlarmFromDate(target, label);
}

/**
 * Parses natural-language alarm commands such as:
 * - "Set an alarm for 7:30 AM"
 * - "Set alarm for 6 PM"
 * - "Set an alarm for 18:45"
 * - "Set an alarm for 5 minutes" / "in 10 mins"
 * - "Set an alarm for 7:30 AM to take medicine"
 * - "Subah 6 baje ka alarm lagao" / "5 minute baad alarm set karo"
 */
export function parseAlarmCommand(input: string, now: Date = new Date()): ParsedAlarmIntent {
  const raw = input.trim();
  if (!raw) return { isAlarmIntent: false };

  const lower = raw.toLowerCase();

  // Detect clear alarm intent
  const hasAlarmKeyword = /\b(set\s+(an?\s+)?alarm|alarm\s+(set|lagao|laga\s*do|rakh\s*do|karo|baja|for|at)|wake\s+me\s+up\s+(at|in))\b/i.test(lower)
    || /\b(subah|sham|raat)?\s*\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|baje)?\s*(?:ka|ke|ki)?\s*alarm\b/i.test(lower);

  if (!hasAlarmKeyword) {
    return { isAlarmIntent: false };
  }

  // Extract optional label (e.g. "called Morning Walk", "to take medicine", "labeled Gym")
  let label = 'Alarm';
  const namedMatch = raw.match(/\b(?:called|labeled|labelled|named|title)\s+["']?([^"'\n]+?)["']?$/i);
  if (namedMatch && namedMatch[1]) {
    label = namedMatch[1].trim();
  } else {
    const toMatch = raw.match(/\b(?:to|for)\s+([a-zA-Z][a-zA-Z0-9\s]{2,40})$/i);
    // Avoid mistaking time phrases like "for tomorrow" or "for 7:30 am" as label
    if (
      toMatch &&
      toMatch[1] &&
      !/^(tomorrow|today|tonight|morning|evening|night|\d|a\.?m\.?|p\.?m\.?|an\s+alarm)/i.test(toMatch[1].trim())
    ) {
      label = toMatch[1].trim();
    }
  }

  // 1. Check relative duration: "in 5 minutes", "for 10 mins", "for 1 hour", "30 seconds", "5 minute baad"
  const relMatch = lower.match(
    /(?:\b(?:in|for|after)\s+)?(\d+(?:\.\d+)?)\s*(seconds?|secs?|s\b|minutes?|mins?|m\b|hours?|hrs?|h\b|ghanta|ghante)(?:\s*baad)?/i
  );
  // Make sure it's not matching e.g. "7:30" or "7 am"
  if (relMatch) {
    const val = parseFloat(relMatch[1]);
    const unit = relMatch[2].toLowerCase();
    if (!Number.isNaN(val) && val > 0) {
      let msToAdd = 0;
      if (unit.startsWith('s')) {
        msToAdd = val * 1000;
      } else if (unit.startsWith('m')) {
        msToAdd = val * 60 * 1000;
      } else if (unit.startsWith('h') || unit.startsWith('ghant')) {
        msToAdd = val * 3600 * 1000;
      }
      if (msToAdd > 0) {
        const target = new Date(now.getTime() + msToAdd);
        return {
          isAlarmIntent: true,
          alarm: {
            time: toTime24String(target),
            date: toLocalDateString(target),
            triggerAt: target.getTime(),
            label,
          },
        };
      }
    }
  }

  // 2. Check explicit clock time: "7:30 AM", "7:30 pm", "7am", "18:45", "at 7", "6 baje", "8 o'clock"
  const isTomorrow = /\b(tomorrow|kal)\b/i.test(lower);
  const hasMorningHint = /\b(morning|subah|fajr)\b/i.test(lower);
  const hasEveningHint = /\b(evening|night|tonight|sham|shaam|raat)\b/i.test(lower);

  // Clean out relative/unrelated numbers and look for clock patterns
  const timeWithMeridiem = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i);
  const time24OrColon = lower.match(/\b(\d{1,2}):(\d{2})\b/);
  const bareClockHour = lower.match(/(?:\b(?:for|at|on)\s+|subah\s+|sham\s+|raat\s+)(\d{1,2})(?:\s*(?:o'?clock|baje))?\b/i)
    || lower.match(/\b(\d{1,2})\s*(?:o'?clock|baje)\b/i);

  let hours: number | null = null;
  let minutes = 0;
  let explicitMeridiem: 'am' | 'pm' | null = null;

  if (timeWithMeridiem) {
    hours = parseInt(timeWithMeridiem[1], 10);
    minutes = timeWithMeridiem[2] ? parseInt(timeWithMeridiem[2], 10) : 0;
    const mer = timeWithMeridiem[3].replace(/\./g, '').toLowerCase();
    explicitMeridiem = mer === 'pm' ? 'pm' : 'am';
  } else if (time24OrColon) {
    hours = parseInt(time24OrColon[1], 10);
    minutes = parseInt(time24OrColon[2], 10);
    if (hours > 12) {
      // Strictly 24h
    } else if (hasEveningHint && hours < 12) {
      explicitMeridiem = 'pm';
    } else if (hasMorningHint && hours === 12) {
      explicitMeridiem = 'am';
    }
  } else if (bareClockHour) {
    hours = parseInt(bareClockHour[1], 10);
    minutes = 0;
    if (hasEveningHint) explicitMeridiem = 'pm';
    else if (hasMorningHint) explicitMeridiem = 'am';
  }

  if (hours === null || Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59 || hours > 23) {
    return { isAlarmIntent: true, missingTime: true };
  }

  if (explicitMeridiem === 'pm' && hours >= 1 && hours <= 11) {
    hours += 12;
  } else if (explicitMeridiem === 'am' && hours === 12) {
    hours = 0;
  } else if (explicitMeridiem === null && hours >= 1 && hours <= 12 && !time24OrColon) {
    // Bare hour like "Set an alarm for 7" without AM/PM:
    // Pick the next upcoming occurrence of that hour (AM or PM)
    const amCandidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours === 12 ? 0 : hours, minutes, 0, 0);
    const pmCandidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours === 12 ? 12 : hours + 12, minutes, 0, 0);
    if (!isTomorrow) {
      if (amCandidate.getTime() > now.getTime()) {
        hours = amCandidate.getHours();
      } else if (pmCandidate.getTime() > now.getTime()) {
        hours = pmCandidate.getHours();
      } else {
        hours = amCandidate.getHours();
      }
    }
  }

  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  if (isTomorrow) {
    target.setDate(target.getDate() + 1);
  } else if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }

  return {
    isAlarmIntent: true,
    alarm: {
      time: toTime24String(target),
      date: toLocalDateString(target),
      triggerAt: target.getTime(),
      label,
    },
  };
}

/**
 * Requests browser Notification permission safely
 */
export async function requestAlarmNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Triggers a local browser Notification if permission is granted
 */
export function triggerAlarmBrowserNotification(alarm: Alarm): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const timeLabel = formatAlarmTime12h(alarm.time);
    new Notification(`URFI Alarm · ${timeLabel}`, {
      body: alarm.label && alarm.label !== 'Alarm' ? alarm.label : `Your alarm for ${timeLabel} is ringing.`,
      tag: alarm.id,
      requireInteraction: true,
    });
  } catch (err) {
    console.warn('Browser notification failed:', err);
  }
}

/**
 * Plays a single crisp futuristic alarm chime sequence using Web Audio API
 */
export function playAlarmChimeOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [
      { freq: 659.25, delay: 0, dur: 0.18 },    // E5
      { freq: 880.0, delay: 0.18, dur: 0.18 },  // A5
      { freq: 1046.5, delay: 0.36, dur: 0.35 }, // C6
      { freq: 880.0, delay: 0.78, dur: 0.25 },  // A5
    ];

    notes.forEach(({ freq, delay, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.22, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch (err) {
    console.warn('Alarm chime failed:', err);
  }
}

/**
 * Starts a repeating alarm sound loop and returns a cleanup/stop function.
 * Automatically stops after 60 seconds as a safety guard.
 */
export function startAlarmLoop(): () => void {
  playAlarmChimeOnce();
  const intervalId = setInterval(() => {
    playAlarmChimeOnce();
  }, 2200);

  const safetyTimeoutId = setTimeout(() => {
    clearInterval(intervalId);
  }, 60000);

  return () => {
    clearInterval(intervalId);
    clearTimeout(safetyTimeoutId);
  };
}

/**
 * Parses natural-language reminder commands such as:
 * - "Remind me to call Ali at 6 PM"
 * - "Set a reminder for 8:30 AM to take medicine"
 * - "10 minute baad yaad dilana chai peeni hai"
 * - "Mujhe 5 baje meeting ka yaad dilao"
 */
export function parseReminderCommand(input: string, now: Date = new Date()): ParsedReminderIntent {
  const raw = input.trim();
  if (!raw) return { isReminderIntent: false };

  const lower = raw.toLowerCase();
  const hasReminderKeyword =
    /\b(remind\s+me|set\s+(a\s+)?reminder|add\s+(a\s+)?reminder|reminder\s+(for|at|lagao|set|rakh)|yaad\s*(dila|dilana|dilao|karwa|rakh))\b/i.test(
      lower
    );

  if (!hasReminderKeyword) {
    return { isReminderIntent: false };
  }

  // Extract a clean reminder title
  let title = raw
    .replace(/\b(please|urfi|mujhe|mjhe|kindly|yaad\s*(dila|dilana|dilao|dila\s*dena|karwa\s*dena)|set\s+(a\s+)?reminder|add\s+(a\s+)?reminder|remind\s+me)\b/gi, ' ')
    .replace(/\b(at|for|in|after|on|to)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|minutes?|mins?|hours?|hrs?|seconds?|secs?|baje|minute|ghanta|ghante)?\b/gi, ' ')
    .replace(/\b(tomorrow|today|tonight|kal|aaj|subah|shaam|sham|raat|baad)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (title.toLowerCase().startsWith('to ')) {
    title = title.slice(3).trim();
  }
  if (!title || title.length < 2) {
    title = 'URFI Reminder';
  }

  // Reuse time parsing logic by normalizing keyword into alarm parser
  const normalizedForTime = raw
    .replace(/\b(remind\s+me|set\s+(a\s+)?reminder|add\s+(a\s+)?reminder|reminder)\b/i, 'set alarm')
    .replace(/\byaad\s*(dila|dilana|dilao|dila\s*dena)\b/i, 'alarm set karo');

  const timeParsed = parseAlarmCommand(normalizedForTime, now);
  if (timeParsed.alarm) {
    return {
      isReminderIntent: true,
      reminder: {
        title,
        date: timeParsed.alarm.date,
        time: timeParsed.alarm.time,
      },
    };
  }

  return { isReminderIntent: true, missingTime: true };
}

export function triggerReminderBrowserNotification(reminder: Reminder): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    new Notification(`URFI Reminder · ${formatAlarmTime12h(reminder.time)}`, {
      body: reminder.title,
      tag: reminder.id,
      requireInteraction: true,
    });
  } catch (err) {
    console.warn('Reminder browser notification failed:', err);
  }
}
