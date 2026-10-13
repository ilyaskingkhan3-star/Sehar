import React, { useState, useEffect } from 'react';
import { Mail, Check, RefreshCw, LogOut, ArrowRight, ShieldCheck, Send } from 'lucide-react';
import { User } from 'firebase/auth';
import { 
  initDriveAuth, 
  googleSignIn, 
  googleSignOut 
} from '../services/googleDriveService';
import { getGmailProfile, GmailProfile } from '../services/gmailService';
import { ThemeMode } from '../types';

interface GmailSettingsSectionProps {
  onOpenGmailModal: () => void;
  currentTheme?: ThemeMode;
}

export const GmailSettingsSection: React.FC<GmailSettingsSectionProps> = ({
  onOpenGmailModal,
  currentTheme = 'ilyas-cyber'
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [gmailProfile, setGmailProfile] = useState<GmailProfile | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initDriveAuth(
      async (user, token) => {
        setCurrentUser(user);
        setHasToken(!!token);
        if (token) {
          try {
            const prof = await getGmailProfile();
            setGmailProfile(prof);
          } catch (_) {}
        }
      },
      () => {
        setCurrentUser(null);
        setHasToken(false);
        setGmailProfile(null);
      }
    );
    return () => unsub();
  }, []);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setSyncStatus(null);
    try {
      const res = await googleSignIn();
      setCurrentUser(res.user);
      setHasToken(true);
      setSyncStatus('Connected to Gmail');
      try {
        const prof = await getGmailProfile();
        setGmailProfile(prof);
      } catch (_) {}
      setTimeout(() => setSyncStatus(null), 3000);
    } catch (err: any) {
      setSyncStatus(err.message || 'Sign in failed');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setCurrentUser(null);
      setHasToken(false);
      setGmailProfile(null);
      setSyncStatus('Disconnected');
      setTimeout(() => setSyncStatus(null), 2500);
    } catch (err: any) {
      setSyncStatus('Sign out failed');
    }
  };

  return (
    <section className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#00E5FF]" />
          <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
            GMAIL WORKSPACE INTEGRATION
          </h2>
        </div>
        <span className={`text-[9px] font-mono px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
          hasToken 
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 font-semibold' 
            : 'bg-white/[0.04] text-[#9AA4B2] border-white/10'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${hasToken ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
          {hasToken ? 'Connected' : 'Offline'}
        </span>
      </div>

      <p className="text-xs text-[#9AA4B2] font-sans leading-relaxed">
        Connect your Gmail account to read, draft, search, and send emails directly through URFI ILYAS.
      </p>

      {/* Account Status Box */}
      <div className="p-3 rounded-xl bg-[#050816] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`p-2 rounded-lg border shrink-0 ${
            hasToken 
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
              : 'bg-white/[0.04] border-white/10 text-slate-400'
          }`}>
            <Mail className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-mono text-white font-semibold truncate">
              {currentUser?.email || (hasToken ? 'Google Account Connected' : 'No Account Linked')}
            </p>
            <p className="text-[10px] text-[#9AA4B2] font-mono truncate">
              {hasToken 
                ? (gmailProfile ? `${gmailProfile.messagesTotal.toLocaleString()} messages total` : 'Authorized via Google OAuth') 
                : 'Sign in to access Gmail features'}
            </p>
          </div>
        </div>

        {/* Action Button */}
        <div>
          {hasToken ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenGmailModal}
                className="px-3 py-1.5 rounded-xl bg-[#00BFFF]/15 hover:bg-[#00BFFF]/25 border border-[#00BFFF]/30 text-xs font-mono text-[#00E5FF] font-semibold flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(0,191,255,0.2)]"
              >
                <span>Open Gmail Hub</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="p-1.5 rounded-xl text-[#9AA4B2] hover:text-rose-400 hover:bg-rose-500/10 border border-white/5 transition-all"
                title="Disconnect Account"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isLoggingIn}
              className="px-4 py-1.5 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.4)] hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              {isLoggingIn ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{isLoggingIn ? 'Connecting...' : 'Connect Gmail'}</span>
            </button>
          )}
        </div>
      </div>

      {syncStatus && (
        <p className="text-[10px] font-mono text-cyan-300 animate-in fade-in">
          {syncStatus}
        </p>
      )}
    </section>
  );
};

export default GmailSettingsSection;
