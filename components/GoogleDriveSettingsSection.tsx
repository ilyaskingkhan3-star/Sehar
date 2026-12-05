import React from 'react';
import { HardDrive, ArrowRight } from 'lucide-react';
import { ThemeMode } from '../types';
import { THEMES } from '../services/theme';

interface GoogleDriveSettingsSectionProps {
  onOpenDriveModal?: () => void;
  currentTheme?: ThemeMode;
}

export const GoogleDriveSettingsSection: React.FC<GoogleDriveSettingsSectionProps> = ({
  onOpenDriveModal = () => {},
  currentTheme = 'urfi-futuristic',
}) => {
  const activeColor = (THEMES as Record<string, any>)[currentTheme]?.primaryColor || '#06b6d4';

  return (
    <section className="space-y-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 relative overflow-hidden transition-all">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-xl flex items-center justify-center border"
            style={{
              backgroundColor: `${activeColor}15`,
              borderColor: `${activeColor}40`,
              color: activeColor,
            }}
          >
            <HardDrive className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
              Google Drive Workspace
            </h3>
            <p className="text-[9px] text-slate-400 mt-0.5">
              Backup notes, tasks, and search workspace files
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenDriveModal}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold transition-colors cursor-pointer"
        >
          <span>Manage</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>
    </section>
  );
};

export default GoogleDriveSettingsSection;
