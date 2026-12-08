import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  HardDrive,
  Search,
  RefreshCw,
  Folder,
  FileText,
  FileSpreadsheet,
  File,
  Upload,
  FolderPlus,
  FilePlus,
  Trash2,
  Edit3,
  ExternalLink,
  Sparkles,
  LogOut,
  ArrowLeft,
  Save,
  DownloadCloud,
  AlertTriangle,
  X,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Alarm, Note, Task, ThemeMode, UserProfile } from '../types';
import { THEMES } from '../services/theme';
import { analyzeDocument } from '../services/geminiService';
import {
  DriveFileItem,
  initDriveAuth,
  subscribeDriveAuth,
  googleDriveSignIn,
  googleDriveLogout,
  getDriveAccessToken,
  listDriveFiles,
  readDriveFileText,
  uploadTextFileToDrive,
  uploadBlobToDrive,
  createDriveFolder,
  updateDriveFileContent,
  renameDriveFile,
  deleteDriveFile,
  isSafeHttpsUrl,
} from '../services/googleDriveService';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeMode;
  notes: Note[];
  tasks: Task[];
  alarms: Alarm[];
  onRestoreBackup: (notes: Note[], tasks: Task[], mode: 'merge' | 'replace') => void;
  profile: UserProfile;
  onUrfiMessage?: (userText: string, assistantText: string) => void;
}

type ConfirmActionState =
  | { type: 'delete'; file: DriveFileItem }
  | { type: 'overwrite'; file: DriveFileItem; content: string }
  | { type: 'rename'; file: DriveFileItem; newName: string }
  | { type: 'restore'; file: DriveFileItem; notes: Note[]; tasks: Task[] }
  | null;

function formatBytes(bytesStr?: string): string {
  if (!bytesStr) return '';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="gsi-material-button inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 active:scale-[0.98] text-[#1f1f1f] font-medium text-sm border border-[#747775]/40 shadow-md transition-all cursor-pointer disabled:opacity-60"
    style={{ fontFamily: "'Roboto', 'Inter', sans-serif" }}
  >
    <span className="gsi-material-button-icon w-5 h-5 shrink-0 block">
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        style={{ display: 'block', width: '100%', height: '100%' }}
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
        <path fill="none" d="M0 0h48v48H0z" />
      </svg>
    </span>
    <span className="gsi-material-button-contents whitespace-nowrap">{label}</span>
  </button>
);

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  notes,
  tasks,
  alarms,
  onRestoreBackup,
  profile,
  onUrfiMessage,
}) => {
  const themeObj = (THEMES as Record<string, any>)[currentTheme] || THEMES['urfi-futuristic'];
  const primaryColor = themeObj.primaryColor || '#06b6d4';

  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getDriveAccessToken());
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'folders' | 'docs' | 'backups'>('all');
  const [folderStack, setFolderStack] = useState<{ id: string; name: string }[]>([]);

  const [selectedFile, setSelectedFile] = useState<DriveFileItem | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [editedContent, setEditedContent] = useState('');
  const [isEditableFile, setIsEditableFile] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);

  const [showCreateBox, setShowCreateBox] = useState<'file' | 'folder' | null>(null);
  const [newItemName, setNewItemName] = useState('');
  const [newFileBody, setNewFileBody] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);

  const currentFolderId = folderStack.length > 0 ? folderStack[folderStack.length - 1].id : undefined;

  useEffect(() => {
    const unsubInit = initDriveAuth(
      (user) => {
        setUserEmail(user.email || user.displayName || 'Google User');
        setNeedsAuth(false);
      },
      () => {
        setNeedsAuth(true);
      }
    );
    const unsubSub = subscribeDriveAuth(({ user, hasToken }) => {
      setUserEmail(user?.email || user?.displayName || null);
      setNeedsAuth(!hasToken);
    });
    return () => {
      unsubInit();
      unsubSub();
    };
  }, []);

  const loadFiles = useCallback(async () => {
    if (!getDriveAccessToken()) {
      setNeedsAuth(true);
      return;
    }
    setIsLoadingFiles(true);
    setStatusMessage(null);
    try {
      const list = await listDriveFiles({
        query: searchQuery,
        folderId: currentFolderId,
        mimeFilter,
      });
      setFiles(list);
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
      } else {
        setStatusMessage({ type: 'err', text: err?.message || 'Drive files load nahi ho sake.' });
      }
    } finally {
      setIsLoadingFiles(false);
    }
  }, [searchQuery, currentFolderId, mimeFilter]);

  useEffect(() => {
    if (isOpen && !needsAuth) {
      loadFiles();
    }
  }, [isOpen, needsAuth, loadFiles]);

  if (!isOpen) return null;

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setStatusMessage(null);
    try {
      const result = await googleDriveSignIn();
      setUserEmail(result.user.email || result.user.displayName || 'Google User');
      setNeedsAuth(false);
    } catch (err: any) {
      setStatusMessage({
        type: 'err',
        text: err?.message || 'Google Sign-In mukammal nahi ho saka.',
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await googleDriveLogout();
    setFiles([]);
    setSelectedFile(null);
    setFolderStack([]);
    setNeedsAuth(true);
  };

  const handleOpenItem = async (item: DriveFileItem) => {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      setFolderStack((prev) => [...prev, { id: item.id, name: item.name }]);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(item);
    setFileContent('');
    setEditedContent('');
    setAiSummary(null);
    setIsReadingFile(true);
    setStatusMessage(null);
    try {
      const { text, isEditable } = await readDriveFileText(item.id, item.mimeType);
      setFileContent(text);
      setEditedContent(text);
      setIsEditableFile(isEditable);
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
      } else {
        setStatusMessage({ type: 'err', text: err?.message || 'File read nahi ho saki.' });
      }
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleSummarizeWithUrfi = async () => {
    if (!selectedFile || !fileContent.trim()) return;
    setIsSummarizing(true);
    setStatusMessage(null);
    try {
      const summary = await analyzeDocument({
        content: fileContent,
        filename: selectedFile.name,
        query: 'Is Google Drive file ka asaan aur mukhtasar khulasa (summary) aur zaroori points Roman Urdu mein dein.',
        profile,
      });
      setAiSummary(summary);
      onUrfiMessage?.(`[Google Drive: ${selectedFile.name}] Summarize`, summary);
    } catch (err: any) {
      setStatusMessage({ type: 'err', text: err?.message || 'Urfi summary tayyar nahi kar saki.' });
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleBackupToDrive = async () => {
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const dateStr = new Date().toISOString().slice(0, 10);
      const payload = JSON.stringify(
        {
          app: 'URFI Voice AI Assistant',
          exportedAt: new Date().toISOString(),
          notes,
          tasks,
          alarms,
        },
        null,
        2
      );
      const created = await uploadTextFileToDrive({
        name: `urfi-backup-${dateStr}.json`,
        content: payload,
        mimeType: 'application/json',
        parentId: currentFolderId,
      });
      setStatusMessage({
        type: 'ok',
        text: `Backup "${created.name}" Google Drive mein save ho gaya!`,
      });
      await loadFiles();
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') setNeedsAuth(true);
      else setStatusMessage({ type: 'err', text: err?.message || 'Drive backup fail ho gaya.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const uploaded = await uploadBlobToDrive({ file, parentId: currentFolderId });
      setStatusMessage({ type: 'ok', text: `"${uploaded.name}" Drive par upload ho gayi!` });
      await loadFiles();
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') setNeedsAuth(true);
      else setStatusMessage({ type: 'err', text: err?.message || 'Upload fail ho gaya.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      if (showCreateBox === 'folder') {
        await createDriveFolder(newItemName.trim(), currentFolderId);
        setStatusMessage({ type: 'ok', text: `Folder "${newItemName.trim()}" ban gaya!` });
      } else if (showCreateBox === 'file') {
        const finalName = newItemName.includes('.') ? newItemName.trim() : `${newItemName.trim()}.txt`;
        await uploadTextFileToDrive({
          name: finalName,
          content: newFileBody || 'Created with URFI Assistant',
          mimeType: 'text/plain',
          parentId: currentFolderId,
        });
        setStatusMessage({ type: 'ok', text: `File "${finalName}" Drive mein ban gayi!` });
      }
      setShowCreateBox(null);
      setNewItemName('');
      setNewFileBody('');
      await loadFiles();
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') setNeedsAuth(true);
      else setStatusMessage({ type: 'err', text: err?.message || 'Creation fail ho gayi.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      if (confirmAction.type === 'delete') {
        await deleteDriveFile(confirmAction.file.id);
        setStatusMessage({
          type: 'ok',
          text: `"${confirmAction.file.name}" Google Drive se delete kar di gayi.`,
        });
        if (selectedFile?.id === confirmAction.file.id) {
          setSelectedFile(null);
          setFileContent('');
        }
        await loadFiles();
      } else if (confirmAction.type === 'overwrite') {
        await updateDriveFileContent(
          confirmAction.file.id,
          confirmAction.content,
          confirmAction.file.mimeType || 'text/plain'
        );
        setFileContent(confirmAction.content);
        setStatusMessage({
          type: 'ok',
          text: `"${confirmAction.file.name}" mein tabdeeli save ho gayi!`,
        });
        await loadFiles();
      } else if (confirmAction.type === 'rename') {
        const updated = await renameDriveFile(confirmAction.file.id, renameDraft);
        setStatusMessage({ type: 'ok', text: `File ka naam "${updated.name}" rakh diya gaya.` });
        if (selectedFile?.id === confirmAction.file.id) {
          setSelectedFile(updated);
        }
        await loadFiles();
      } else if (confirmAction.type === 'restore') {
        onRestoreBackup(confirmAction.notes, confirmAction.tasks, 'merge');
        setStatusMessage({
          type: 'ok',
          text: `Backup restore ho gaya (${confirmAction.notes.length} notes, ${confirmAction.tasks.length} tasks).`,
        });
      }
      setConfirmAction(null);
    } catch (err: any) {
      if (err?.message === 'AUTH_REQUIRED') {
        setNeedsAuth(true);
        setConfirmAction(null);
      } else {
        setStatusMessage({ type: 'err', text: err?.message || 'Operation mukammal nahi ho saka.' });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const tryPrepareBackupRestore = () => {
    if (!selectedFile || !fileContent) return;
    try {
      const parsed = JSON.parse(fileContent);
      const parsedNotes = Array.isArray(parsed?.notes) ? parsed.notes : [];
      const parsedTasks = Array.isArray(parsed?.tasks) ? parsed.tasks : [];
      if (parsedNotes.length === 0 && parsedTasks.length === 0) {
        setStatusMessage({ type: 'err', text: 'Is JSON file mein koi Urfi notes ya tasks nahi mile.' });
        return;
      }
      setConfirmAction({
        type: 'restore',
        file: selectedFile,
        notes: parsedNotes,
        tasks: parsedTasks,
      });
    } catch {
      setStatusMessage({ type: 'err', text: 'Valid JSON backup file nahi hai.' });
    }
  };

  const renderFileIcon = (mimeType: string) => {
    if (mimeType === 'application/vnd.google-apps.folder') {
      return <Folder className="w-4 h-4 text-amber-400 shrink-0" />;
    }
    if (mimeType.includes('spreadsheet')) {
      return <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
    if (mimeType.includes('document') || mimeType.startsWith('text/') || mimeType === 'application/json') {
      return <FileText className="w-4 h-4 text-sky-400 shrink-0" />;
    }
    return <File className="w-4 h-4 text-slate-400 shrink-0" />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      <div className="glass-panel w-full max-w-4xl max-h-[88vh] rounded-3xl border border-[var(--theme-border)] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex justify-between items-center bg-slate-950/75">
          <div className="flex items-center gap-3">
            <div
              className="p-2 rounded-xl text-slate-950 font-bold"
              style={{ backgroundColor: primaryColor }}
            >
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2
                className="text-xs sm:text-sm font-bold tracking-[0.18em] uppercase"
                style={{ color: primaryColor }}
              >
                GOOGLE DRIVE WORKSPACE
              </h2>
              <p className="text-[10px] text-slate-400 font-mono">
                {userEmail && !needsAuth
                  ? `Connected: ${userEmail}`
                  : 'Connect Google Drive to browse, summarize & backup files'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!needsAuth && (
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10 text-[10px] font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Sign out from Google Drive"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors cursor-pointer"
              title="Close Google Drive"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status Feedback Banner */}
        {statusMessage && (
          <div
            className={`px-4 py-2 text-xs font-mono flex items-center justify-between border-b ${
              statusMessage.type === 'ok'
                ? 'bg-emerald-950/70 border-emerald-500/30 text-emerald-200'
                : 'bg-rose-950/70 border-rose-500/30 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              )}
              <span>{statusMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="p-0.5 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 no-scrollbar">
          {needsAuth ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center space-y-5">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center border shadow-lg"
                style={{
                  backgroundColor: `${primaryColor}15`,
                  borderColor: `${primaryColor}40`,
                  color: primaryColor,
                }}
              >
                <HardDrive className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-md">
                <h3 className="text-base sm:text-lg font-bold text-white">
                  Google Drive se Connect Karein
                </h3>
                <p className="text-xs text-slate-300 font-mono leading-relaxed">
                  Apni Google Drive files browse karne, documents ko URFI se summarize karwane, aur notes/tasks ka backup Drive par save karne ke liye Sign in with Google par click karein.
                </p>
              </div>
              <GoogleSignInButton
                onClick={handleLogin}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Signing in...' : 'Sign in with Google'}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBackupToDrive}
                    disabled={isSubmitting}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold text-slate-950 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>Backup App to Drive</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload File</span>
                  </button>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    hidden
                    onChange={handleFileUpload}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateBox(showCreateBox === 'file' ? null : 'file');
                      setNewItemName('');
                      setNewFileBody('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                    <span>New Note File</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateBox(showCreateBox === 'folder' ? null : 'folder');
                      setNewItemName('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>New Folder</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={loadFiles}
                  disabled={isLoadingFiles}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 border border-cyan-500/30 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Inline Create File / Folder Form */}
              {showCreateBox && (
                <form
                  onSubmit={handleCreateSubmit}
                  className="p-3.5 rounded-2xl bg-slate-900/80 border border-cyan-500/30 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-cyan-300">
                      {showCreateBox === 'folder' ? 'Naya Folder Banayein' : 'Nayi Text File Drive Par Save Karein'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCreateBox(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder={showCreateBox === 'folder' ? 'Folder name...' : 'File name (e.g. meeting-notes.txt)...'}
                    required
                    className="w-full bg-slate-950/70 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                  />
                  {showCreateBox === 'file' && (
                    <textarea
                      value={newFileBody}
                      onChange={(e) => setNewFileBody(e.target.value)}
                      placeholder="File content likhein..."
                      rows={3}
                      className="w-full bg-slate-950/70 border border-white/15 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-400 resize-none"
                    />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCreateBox(null)}
                      className="px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:bg-white/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold text-slate-950 cursor-pointer"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {isSubmitting ? 'Saving...' : 'Create'}
                    </button>
                  </div>
                </form>
              )}

              {/* Search, Breadcrumbs & Filter */}
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Google Drive files talash karein..."
                    className="w-full bg-slate-950/60 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {([
                    { id: 'all', label: 'All' },
                    { id: 'folders', label: 'Folders' },
                    { id: 'docs', label: 'Docs' },
                    { id: 'backups', label: 'Backups' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMimeFilter(tab.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-mono uppercase tracking-wider cursor-pointer transition-colors ${
                        mimeFilter === tab.id
                          ? 'text-slate-950 font-bold'
                          : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                      }`}
                      style={mimeFilter === tab.id ? { backgroundColor: primaryColor } : undefined}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Breadcrumbs */}
              {folderStack.length > 0 && (
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300 bg-white/[0.03] px-3 py-1.5 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setFolderStack([]);
                      setSelectedFile(null);
                    }}
                    className="hover:text-cyan-300 cursor-pointer font-semibold"
                  >
                    My Drive
                  </button>
                  {folderStack.map((f, idx) => (
                    <React.Fragment key={f.id}>
                      <span className="text-slate-500">/</span>
                      <button
                        type="button"
                        onClick={() => {
                          setFolderStack(folderStack.slice(0, idx + 1));
                          setSelectedFile(null);
                        }}
                        className="hover:text-cyan-300 cursor-pointer truncate max-w-[140px]"
                      >
                        {f.name}
                      </button>
                    </React.Fragment>
                  ))}
                  <button
                    type="button"
                    onClick={() => setFolderStack((prev) => prev.slice(0, -1))}
                    className="ml-auto flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" /> Back
                  </button>
                </div>
              )}

              {/* Split Layout: File List + Preview/Summary */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className={`${selectedFile ? 'lg:col-span-6' : 'lg:col-span-12'} space-y-1.5 max-h-[46vh] overflow-y-auto pr-1 no-scrollbar`}>
                  {isLoadingFiles ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400 font-mono text-xs">
                      <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                      <span>Google Drive files load ho rahi hain...</span>
                    </div>
                  ) : files.length === 0 ? (
                    <div className="py-12 text-center text-slate-500 font-mono text-xs border border-dashed border-white/10 rounded-2xl">
                      Koi file nahi mili. Naya backup upload karein ya search filter change karein.
                    </div>
                  ) : (
                    files.map((item) => {
                      const isActive = selectedFile?.id === item.id;
                      const isFolder = item.mimeType === 'application/vnd.google-apps.folder';
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleOpenItem(item)}
                          className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isActive
                              ? 'bg-cyan-500/15 border-cyan-400/60'
                              : 'bg-slate-900/50 border-white/10 hover:border-white/25 hover:bg-slate-900/80'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {renderFileIcon(item.mimeType)}
                            <div className="min-w-0">
                              <div className="text-xs font-mono font-semibold text-slate-100 truncate">
                                {item.name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2">
                                <span>{isFolder ? 'Folder' : formatBytes(item.size) || 'Google File'}</span>
                                {item.modifiedTime && (
                                  <span>• {new Date(item.modifiedTime).toLocaleDateString()}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isSafeHttpsUrl(item.webViewLink) && (
                              <a
                                href={item.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/5"
                                title="Open in Google Drive"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setRenameDraft(item.name);
                                setConfirmAction({
                                  type: 'rename',
                                  file: item,
                                  newName: item.name,
                                });
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-white/5 cursor-pointer"
                              title="Rename file"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: 'delete', file: item })}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                              title="Delete file"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* File Preview & Urfi AI Panel */}
                {selectedFile && (
                  <div className="lg:col-span-6 p-3.5 rounded-2xl bg-slate-950/75 border border-white/10 flex flex-col gap-3 max-h-[46vh]">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderFileIcon(selectedFile.mimeType)}
                        <span className="text-xs font-mono font-bold text-white truncate">
                          {selectedFile.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {isReadingFile ? (
                      <div className="flex-1 flex items-center justify-center py-8 text-xs font-mono text-slate-400 gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                        <span>File parhi ja rahi hai...</span>
                      </div>
                    ) : (
                      <>
                        {isEditableFile ? (
                          <textarea
                            value={editedContent}
                            onChange={(e) => setEditedContent(e.target.value)}
                            className="flex-1 min-h-[140px] w-full bg-black/40 border border-white/10 rounded-xl p-2.5 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-cyan-400 resize-none"
                          />
                        ) : (
                          <pre className="flex-1 min-h-[140px] overflow-auto bg-black/40 border border-white/10 rounded-xl p-2.5 text-[11px] font-mono text-slate-200 whitespace-pre-wrap break-words">
                            {fileContent || 'Preview unavailable.'}
                          </pre>
                        )}

                        {aiSummary && (
                          <div className="p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-[11px] font-mono text-cyan-100 max-h-32 overflow-y-auto whitespace-pre-wrap">
                            <div className="text-[10px] font-bold uppercase text-cyan-300 mb-1">
                              URFI Summary
                            </div>
                            {aiSummary}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={handleSummarizeWithUrfi}
                            disabled={isSummarizing || !fileContent.trim()}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-mono font-bold text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            style={{ backgroundColor: primaryColor }}
                          >
                            {isSummarizing ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>{isSummarizing ? 'Summarizing...' : 'Summarize with Urfi'}</span>
                          </button>

                          {isEditableFile && editedContent !== fileContent && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: 'overwrite',
                                  file: selectedFile,
                                  content: editedContent,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-[11px] font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save Changes</span>
                            </button>
                          )}

                          {selectedFile.name.endsWith('.json') && fileContent && (
                            <button
                              type="button"
                              onClick={tryPrepareBackupRestore}
                              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-[11px] font-mono font-bold cursor-pointer"
                            >
                              Restore Backup
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Explicit User Confirmation Dialog for Mutating / Destructive Operations */}
      {confirmAction && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="glass-panel w-full max-w-md rounded-2xl border border-white/20 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-xl shrink-0 ${
                  confirmAction.type === 'delete'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white">
                  {confirmAction.type === 'delete' && 'Delete File from Google Drive?'}
                  {confirmAction.type === 'overwrite' && 'Save & Overwrite Drive File?'}
                  {confirmAction.type === 'rename' && 'Rename Google Drive File?'}
                  {confirmAction.type === 'restore' && 'Restore App Backup from Drive?'}
                </h4>
                <p className="text-xs text-slate-300 font-mono leading-relaxed">
                  {confirmAction.type === 'delete' &&
                    `Are you sure you want to permanently delete "${confirmAction.file.name}" from Google Drive? This action cannot be undone.`}
                  {confirmAction.type === 'overwrite' &&
                    `Update and overwrite the contents of "${confirmAction.file.name}" in your Google Drive?`}
                  {confirmAction.type === 'rename' &&
                    `Enter the new name for "${confirmAction.file.name}":`}
                  {confirmAction.type === 'restore' &&
                    `Merge ${confirmAction.notes.length} note(s) and ${confirmAction.tasks.length} task(s) from "${confirmAction.file.name}" into Urfi?`}
                </p>
              </div>
            </div>

            {confirmAction.type === 'rename' && (
              <input
                type="text"
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                className="w-full bg-slate-950 border border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                autoFocus
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-mono text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                disabled={
                  isSubmitting ||
                  (confirmAction.type === 'rename' && !renameDraft.trim())
                }
                className={`px-4 py-2 rounded-xl text-xs font-mono font-bold cursor-pointer disabled:opacity-50 ${
                  confirmAction.type === 'delete'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'text-slate-950'
                }`}
                style={
                  confirmAction.type !== 'delete'
                    ? { backgroundColor: primaryColor }
                    : undefined
                }
              >
                {isSubmitting
                  ? 'Processing...'
                  : confirmAction.type === 'delete'
                  ? 'Delete'
                  : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GoogleDriveModal;
