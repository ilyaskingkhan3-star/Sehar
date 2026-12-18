import React, { useState, useEffect } from 'react';
import { Bell, Clock, Calendar, Plus, Trash2, CheckCircle, Volume2, ShieldAlert } from 'lucide-react';
import { Reminder, UserProfile } from '../types';
import { playAlarmChimeOnce } from '../services/alarmService';

interface RemindersViewProps {
  profile: UserProfile;
  reminders: Reminder[];
  onRemindersChange: (reminders: Reminder[]) => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  profile,
  reminders,
  onRemindersChange,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('18:00');
  const [notifPermission, setNotifPermission] = useState<string>('default');

  const isUrdu = profile.language === 'ur';
  const isRoman = profile.language === 'roman-ur';

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setNotifPermission(perm);
      } catch (e) {
        console.error('Notification permission error:', e);
      }
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newReminder: Reminder = {
      id: `rem-${Date.now()}`,
      title: title.trim(),
      date,
      time,
      completed: false,
      notified: false,
      createdAt: Date.now(),
    };

    onRemindersChange([newReminder, ...reminders]);
    setTitle('');
  };

  const handleDelete = (id: string) => {
    onRemindersChange(reminders.filter((r) => r.id !== id));
  };

  const handleToggle = (id: string) => {
    onRemindersChange(
      reminders.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
    );
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-3 space-y-5">
      {/* Platform Notification Disclaimer */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-[var(--urfi-text)] flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-300">
            {isUrdu ? 'اطلاع برائے نوٹیفکیشن:' : isRoman ? 'Notification Notice:' : 'Platform Notice:'}
          </p>
          <p className="text-[var(--urfi-text-muted)] leading-relaxed font-sans">
            {isUrdu
              ? 'ویب براؤزر میں بیک گراؤنڈ سسٹم نوٹیفکیشن محدود ہو سکتے ہیں۔ جب تک ایپلیکیشن کھلی رہے گی، الرٹس اور چائمز وقت پر بجیں گے۔'
              : isRoman
              ? 'Web preview mein background notifications limited ho sakti hain. App khuli rehne par in-app reminders aur sound chimes barwaqt chalte hain.'
              : 'Background notifications may be restricted in browsers. In-app alerts and sound chimes trigger accurately while URFI is open.'}
          </p>
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={requestPermission}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold cursor-pointer border border-amber-500/35"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{isUrdu ? 'براؤزر پرمیشن فعال کریں' : 'Enable Browser Permission'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Reminder Form */}
      <div className="p-5 rounded-3xl urfi-glass-card shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs sm:text-sm font-mono uppercase tracking-widest text-[var(--urfi-accent)] font-bold flex items-center gap-2">
            <Bell className="w-4 h-4" />
            <span>{isUrdu ? 'نئی یاد دہانی مقرر کریں' : isRoman ? 'Naya Reminder Set Karein' : 'Schedule Reminder'}</span>
          </h3>
          <span className="text-[11px] text-[var(--urfi-text-muted)] font-mono">
            Voice / Chat: &ldquo;Remind me to call Ali at 6 PM&rdquo;
          </span>
        </div>

        <form onSubmit={handleAdd} className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isUrdu ? 'یاد دہانی کا عنوان (مثلاً ڈاکٹر کی اپائنٹمنٹ، دوا، میٹنگ)...' : 'Reminder title (e.g. Take medicine, Call Ali)...'}
            className="w-full min-h-[42px] bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-accent)]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-2 bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2 focus-within:border-[var(--urfi-accent)]">
              <Calendar className="w-4 h-4 text-[var(--urfi-text-muted)] shrink-0" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-label="Reminder date"
                className="bg-transparent text-xs text-[var(--urfi-text)] outline-none w-full"
              />
            </div>

            <div className="flex items-center gap-2 bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2 focus-within:border-[var(--urfi-accent)]">
              <Clock className="w-4 h-4 text-[var(--urfi-text-muted)] shrink-0" />
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                aria-label="Reminder time"
                className="bg-transparent text-xs text-[var(--urfi-text)] outline-none w-full"
              />
            </div>

            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-xl font-bold text-xs bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-all active:scale-95 shadow-lg cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              <span>{isUrdu ? 'محفوظ کریں' : 'Set Reminder'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Reminders List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--urfi-text-muted)]">
            {isUrdu ? 'مقررہ یاد دہانیاں' : 'Scheduled Reminders'} ({reminders.length})
          </h4>
          <button
            type="button"
            onClick={() => playAlarmChimeOnce()}
            className="text-[11px] text-[var(--urfi-accent)] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'چائم ٹیسٹ کریں' : 'Test Chime'}</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {reminders.map((rem) => (
            <div
              key={rem.id}
              className={`p-4 rounded-2xl urfi-glass-card transition-all flex items-center justify-between gap-3 group ${
                rem.completed ? 'opacity-55' : 'hover:border-[var(--urfi-accent)]/50'
              }`}
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggle(rem.id)}
                  className="hover:scale-110 transition-transform cursor-pointer shrink-0"
                  aria-label={rem.completed ? 'Mark reminder active' : 'Mark reminder completed'}
                >
                  <CheckCircle className={`w-5 h-5 ${rem.completed ? 'text-emerald-400' : 'text-[var(--urfi-text-muted)]'}`} />
                </button>

                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${rem.completed ? 'line-through text-[var(--urfi-text-muted)]' : 'text-[var(--urfi-text)]'}`}>
                    {rem.title}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-[var(--urfi-text-muted)] mt-1 font-mono">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      <span>{rem.date}</span>
                    </span>
                    <span className="flex items-center gap-1 text-[var(--urfi-accent)] font-semibold">
                      <Clock className="w-3 h-3" />
                      <span>{rem.time}</span>
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(rem.id)}
                className="p-2 text-[var(--urfi-text-muted)] hover:text-rose-400 transition-colors rounded-lg hover:bg-rose-500/10 cursor-pointer shrink-0"
                title="Delete"
                aria-label="Delete reminder"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}

          {reminders.length === 0 && (
            <div className="p-12 text-center text-[var(--urfi-text-muted)] urfi-glass-card rounded-3xl space-y-2">
              <Bell className="w-8 h-8 mx-auto opacity-60" />
              <p>{isUrdu ? 'کوئی یاد دہانی شیڈول نہیں ہے۔' : 'No active reminders.'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RemindersView;
