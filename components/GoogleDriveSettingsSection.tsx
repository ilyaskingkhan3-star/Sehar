import React, { useState, useEffect } from 'react';
import { HardDrive, Check, ExternalLink, RefreshCw, UploadCloud, LogOut, ArrowRight, ShieldCheck } from 'lucide-react';
import { User } from 'firebase/auth';
import { 
  initDriveAuth, 
  googleSignIn, 
  googleSignOut, 
  getAccessToken,
  createDriveTextFile 
} from '../services/googleDriveService';
import { Note, Task, ThemeMode } from '../types';
import { THEMES } from '../services/theme';

interface GoogleDriveSettingsSectionProps {
  onOpenDriveModal: () => void;
  notes?: Note[];
  tasks?: Task[];
  currentTheme?: ThemeMode;
}

export const GoogleDriveSettingsSection: React.FC<GoogleDriveSettingsSectionProps> = ({
  onOpenDriveModal,
  notes = [],
  tasks = [],
  currentTheme = 'urfi-futuristic'
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const activeColor = THEMES[currentTheme]?.primaryColor || '#06b6d4';

  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setCurrentUser(user);
        setHasToken(!!token);
      },
      () => {
        setCurrentUser(null);
        setHasToken(false);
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
      setSyncStatus('Connected to Google Drive');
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
      setSyncStatus('Disconnected');
      setTimeout(() => setSyncStatus(null), 2500);
    } catch (err: any) {
      setSyncStatus(err.message || 'Error signing out');
    }
  };

  const handleQuickBackup = async () => {
    setIsBackingUp(true);
    setSyncStatus(null);
    try {
      const backupData = {
        app: 'URFI AI Assistant',
        backupDate: new Date().toISOString(),
        tasksCount: tasks.length,
        notesCount: notes.length,
        tasks,
        notes
      };

      const dateStr = new Date().toISOString().slice(0, 10);
      const fileName = `URFI_AI_Backup_${dateStr}.json`;
      const created = await createDriveTextFile({
        name: fileName,
        content: JSON.stringify(backupData, null, 2),
        mimeType: 'application/json',
        description: 'Auto-sync from URFI AI Assistant'
      });

      setSyncStatus(`Backed up to "${created.name}"`);
      setTimeout(() => setSyncStatus(null), 4000);
    } catch (err: any) {
      setSyncStatus(err.message || 'Backup failed');
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <section className="space-y-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 relative overflow-hidden transition-all">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div 
            className="w-7 h-7 rounded-xl flex items-center justify-center border"
            style={{ 
              backgroundColor: `${activeColor}15`, 
              borderColor: `${activeColor}40`,
              color: activeColor 
            }}
          >
            <HardDrive className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
                Google Drive Workspace
              </h3>
              <span 
                className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider border"
                style={{
                  backgroundColor: hasToken ? 'rgba(16, 185, 129, 0.15)' : `${activeColor}15`,
                  borderColor: hasToken ? 'rgba(16, 185, 129, 0.4)' : `${activeColor}30`,
                  color: hasToken ? '#34d399' : activeColor
                }}
              >
                {hasToken ? 'Connected' : 'Workspace Ready'}
              </span>
            </div>
            <p className="text-[9px] text-slate-400 mt-0.5">
              Sync URFI tasks & notes or browse files in Google Drive
            </p>
          </div>
        </div>

        {hasToken && (
          <button
            onClick={onOpenDriveModal}
            className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold transition-colors"
          >
            <span>Open Explorer</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>

      {syncStatus && (
        <div className="text-[10px] p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 flex items-center gap-1.5">
          <Check className="w-3 h-3 text-cyan-400" />
          <span>{syncStatus}</span>
        </div>
      )}

      {hasToken ? (
        <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              {currentUser?.photoURL ? (
                <img src={currentUser.photoURL} alt="Google" className="w-6 h-6 rounded-full border border-cyan-400/40" />
              ) : (
                <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-[10px] font-bold">
                  {currentUser?.email?.[0]?.toUpperCase() || 'G'}
                </div>
              )}
              <span className="text-slate-200 truncate max-w-[160px] font-mono text-[11px]">
                {currentUser?.email}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleQuickBackup}
                disabled={isBackingUp}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-cyan-200 text-[10px] font-semibold hover:bg-cyan-500/30 active:scale-95 transition-all flex items-center gap-1"
                title="Backup URFI notes and tasks to Google Drive"
              >
                <UploadCloud className="w-3 h-3" />
                <span>{isBackingUp ? 'Syncing...' : 'Sync Backup'}</span>
              </button>
              <button
                onClick={handleSignOut}
                className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                title="Disconnect Google Drive"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-white/5 text-[9px] text-slate-400">
            <span className="flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              <span>Full Google Drive Scopes Active</span>
            </span>
            <button
              onClick={onOpenDriveModal}
              className="text-cyan-400 hover:underline"
            >
              Manage & browse files
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-black/40 border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-[10px] text-slate-400 leading-tight">
            Connect your Google account to browse Drive files, save URFI backups, and create notes directly in Google Drive.
          </div>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isLoggingIn}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white text-slate-900 font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-100 transition-all shrink-0 cursor-pointer shadow-md"
          >
            <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{isLoggingIn ? 'Connecting...' : 'Connect Drive'}</span>
          </button>
        </div>
      )}
    </section>
  );
};

export default GoogleDriveSettingsSection;
