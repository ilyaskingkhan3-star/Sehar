import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { verifyPasscode } from '../services/securityService';

interface AppLockScreenProps {
  portraitUrl: string;
  ownerName: string;
  onUnlock: () => void;
}

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  portraitUrl,
  ownerName,
  onUnlock,
}) => {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || checking) return;
    setChecking(true);
    setError(null);
    const ok = await verifyPasscode(passcode);
    setChecking(false);
    if (ok) {
      setPasscode('');
      onUnlock();
    } else {
      setError('Password ghalat hai. Dobara koshish karein.');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#111114] text-[#F5F0E8] flex items-center justify-center p-5">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl bg-[#202027] border border-[#D6B779]/30 p-6 sm:p-8 text-center space-y-5 shadow-2xl"
      >
        <div className="w-20 h-20 mx-auto rounded-2xl overflow-hidden border-2 border-[#D6B779]">
          <img
            src={portraitUrl}
            alt="URFI"
            className="w-full h-full object-cover object-[50%_14%]"
          />
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D6B779]">
            <Lock className="w-3.5 h-3.5" />
            <span>URFI App Lock</span>
          </div>
          <h1
            className="text-2xl font-semibold text-[#F5F0E8]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Welcome Back, {ownerName || 'Ilyas'}
          </h1>
          <p className="text-xs text-[#B8B1A3]">
            Continue karne ke liye apna App Lock password darj karein.
          </p>
        </div>

        <div className="space-y-2.5 text-left">
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter password"
            autoFocus
            className="w-full px-4 py-3 rounded-xl bg-[#111114] border border-[#D6B779]/30 focus:border-[#D6B779] text-sm text-[#F5F0E8] outline-none text-center tracking-widest"
          />
          {error && <p className="text-xs text-rose-400 text-center">{error}</p>}
        </div>

        <button
          type="submit"
          disabled={!passcode.trim() || checking}
          className="w-full min-h-[48px] rounded-xl bg-[#D6B779] text-[#111114] font-semibold text-sm disabled:opacity-40 cursor-pointer"
        >
          {checking ? 'Verifying…' : 'Unlock URFI'}
        </button>
      </form>
    </div>
  );
};

export default AppLockScreen;
