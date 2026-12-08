import React, { useEffect, useState } from 'react';
import { HardDrive, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ThemeMode } from '../types';
import { THEMES } from '../services/theme';
import {
  subscribeDriveAuth,
  googleDriveSignIn,
  googleDriveLogout,
} from '../services/googleDriveService';
import { GoogleSignInButton } from './GoogleDriveModal';

interface GoogleDriveSettingsSectionProps {
  onOpenDriveModal?: () => void;
  currentTheme?: ThemeMode;
}

export const GoogleDriveSettingsSection: React.FC<GoogleDriveSettingsSectionProps> = ({
  onOpenDriveModal = () => {},
  currentTheme = 'urfi-futuristic',
}) => {
  const activeColor = (THEMES as Record<string, any>)[currentTheme]?.primaryColor || '#06b6d4';
  const [authState, setAuthState] = useState<{ email: string | null; hasToken: boolean }>({
    email: null,
    hasToken: false,
  });
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    return subscribeDriveAuth(({ user, hasToken }) => {
      setAuthState({
        email: user?.email || user?.displayName || null,
        hasToken,
      });
    });
  }, []);

  const handleQuickSignIn = async () => {
    setIsBusy(true);
    try {
      await googleDriveSignIn();
    } catch {
      // User closed popup or declined
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="space-y-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/10 relative overflow-hidden transition-all">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: `${activeColor}15`,
              borderColor: `${activeColor}40`,
              color: activeColor,
            }}
          >
            <HardDrive className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Google Drive Workspace
            </h3>
            <p className="text-[9px] text-slate-400 mt-0.5 truncate">
              {authState.hasToken && authState.email
                ? `Connected: ${authState.email}`
                : 'Backup notes, tasks, and summarize Drive files'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDriveModal}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold transition-colors cursor-pointer shrink-0"
        >
          <span>Open Drive</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {authState.hasToken ? (
        <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Drive Authorized</span>
          </span>
          <button
            type="button"
            onClick={() => googleDriveLogout()}
            className="text-slate-400 hover:text-rose-300 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      ) : (
        <div className="pt-1 flex justify-start">
          <GoogleSignInButton
            onClick={handleQuickSignIn}
            disabled={isBusy}
            label={isBusy ? 'Connecting...' : 'Sign in with Google'}
          />
        </div>
      )}
    </section>
  );
};

export default GoogleDriveSettingsSection;
