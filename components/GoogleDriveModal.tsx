import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  X, 
  Search, 
  RefreshCw, 
  ExternalLink, 
  Trash2, 
  Upload, 
  FileText, 
  Folder, 
  Check, 
  AlertTriangle, 
  HardDrive, 
  Plus, 
  Download, 
  Database, 
  Sparkles, 
  CloudCheck, 
  LogOut,
  FileCode,
  FileSpreadsheet,
  FileCheck,
  Eye
} from 'lucide-react';
import { User } from 'firebase/auth';
import { 
  googleSignIn, 
  googleSignOut, 
  getAccessToken, 
  initDriveAuth, 
  listDriveFiles, 
  deleteDriveFile, 
  createDriveTextFile, 
  uploadDriveFile, 
  formatBytes, 
  getMimeTypeDetails, 
  DriveFileItem 
} from '../services/googleDriveService';
import { Note, Task, ThemeMode } from '../types';
import { THEMES } from '../services/theme';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme?: ThemeMode;
  notes?: Note[];
  tasks?: Task[];
  onAskUrfiAboutFile?: (fileName: string, contentSnippet: string) => void;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({
  isOpen,
  onClose,
  currentTheme = 'urfi-futuristic',
  notes = [],
  tasks = [],
  onAskUrfiAboutFile
}) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'folder' | 'document' | 'spreadsheet' | 'presentation' | 'pdf' | 'image'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Destructive Delete Confirmation State (MANDATORY REQUIREMENT)
  const [fileToDelete, setFileToDelete] = useState<DriveFileItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Backup / Sync State
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteBody, setNewNoteBody] = useState('');

  // File upload input ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeColor = THEMES[currentTheme]?.primaryColor || '#06b6d4';

  // Listen to auth state
  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user, token) => {
        setCurrentUser(user);
        setHasToken(!!token);
      },
      () => {
        setCurrentUser(null);
        setHasToken(false);
        setFiles([]);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch files when user is authenticated
  const fetchFiles = useCallback(async (query = searchQuery) => {
    const token = await getAccessToken();
    if (!token) return;

    setIsLoadingFiles(true);
    setErrorMsg(null);
    try {
      const res = await listDriveFiles({ query: query.trim() || undefined });
      setFiles(res.files || []);
    } catch (err: any) {
      console.error('Fetch Drive Files Error:', err);
      setErrorMsg(err.message || 'Failed to retrieve Google Drive files.');
    } finally {
      setIsLoadingFiles(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    if (isOpen && hasToken) {
      fetchFiles();
    }
  }, [isOpen, hasToken, fetchFiles]);

  // Handle Google Sign-In
  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorMsg(null);
    try {
      const res = await googleSignIn();
      setCurrentUser(res.user);
      setHasToken(true);
      setSuccessMsg('Google Drive connected successfully!');
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchFiles();
    } catch (err: any) {
      console.error('Sign-in failed:', err);
      setErrorMsg(err.message || 'Google Drive authentication was interrupted or failed.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Sign-Out
  const handleSignOut = async () => {
    try {
      await googleSignOut();
      setCurrentUser(null);
      setHasToken(false);
      setFiles([]);
      setSuccessMsg('Signed out of Google Drive.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error signing out.');
    }
  };

  // Handle Explicit Confirmation Delete (MANDATORY REQUIREMENT)
  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      await deleteDriveFile(fileToDelete.id);
      setFiles(prev => prev.filter(f => f.id !== fileToDelete.id));
      setSuccessMsg(`"${fileToDelete.name}" was removed from Google Drive.`);
      setTimeout(() => setSuccessMsg(null), 3500);
      setFileToDelete(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to delete file from Google Drive.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Handle Uploading a file
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoadingFiles(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadDriveFile(file);
      setSuccessMsg(`"${uploaded.name}" uploaded to Google Drive!`);
      setTimeout(() => setSuccessMsg(null), 4000);
      fetchFiles();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to upload file to Google Drive.');
    } finally {
      setIsLoadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Handle Sync / Backup URFI Data to Google Drive
  const handleBackupToDrive = async () => {
    setIsBackingUp(true);
    setErrorMsg(null);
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
      const content = JSON.stringify(backupData, null, 2);

      const created = await createDriveTextFile({
        name: fileName,
        content,
        mimeType: 'application/json',
        description: 'Automated backup of URFI AI tasks and notes'
      });

      setSuccessMsg(`Backup saved to Google Drive as "${created.name}"!`);
      setTimeout(() => setSuccessMsg(null), 4500);
      fetchFiles();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save backup to Google Drive.');
    } finally {
      setIsBackingUp(false);
    }
  };

  // Handle Create Quick Note in Drive
  const handleCreateQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim()) return;

    setIsLoadingFiles(true);
    setErrorMsg(null);
    try {
      const fileName = newNoteTitle.endsWith('.txt') ? newNoteTitle : `${newNoteTitle}.txt`;
      await createDriveTextFile({
        name: fileName,
        content: newNoteBody,
        mimeType: 'text/plain',
        description: 'Created by URFI AI Assistant'
      });

      setNewNoteTitle('');
      setNewNoteBody('');
      setIsCreatingNote(false);
      setSuccessMsg(`Document "${fileName}" created in Google Drive!`);
      setTimeout(() => setSuccessMsg(null), 3500);
      fetchFiles();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create document in Google Drive.');
    } finally {
      setIsLoadingFiles(false);
    }
  };

  // Filter files
  const filteredFiles = files.filter(f => {
    if (selectedFilter === 'all') return true;
    if (selectedFilter === 'folder') return f.mimeType.includes('folder');
    if (selectedFilter === 'document') return f.mimeType.includes('document') || f.mimeType.includes('word');
    if (selectedFilter === 'spreadsheet') return f.mimeType.includes('spreadsheet') || f.mimeType.includes('excel') || f.mimeType.includes('csv');
    if (selectedFilter === 'presentation') return f.mimeType.includes('presentation') || f.mimeType.includes('powerpoint');
    if (selectedFilter === 'pdf') return f.mimeType.includes('pdf');
    if (selectedFilter === 'image') return f.mimeType.includes('image');
    return true;
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-[#090d16]/95 border border-cyan-500/20 shadow-[0_0_50px_rgba(0,240,255,0.15)] overflow-hidden text-slate-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div 
              className="w-10 h-10 rounded-2xl flex items-center justify-center border shadow-lg"
              style={{ 
                backgroundColor: `${activeColor}15`, 
                borderColor: `${activeColor}40`,
                color: activeColor 
              }}
            >
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide font-['Orbitron',sans-serif]">
                  GOOGLE DRIVE
                </h2>
                <span 
                  className="text-[10px] px-2 py-0.5 rounded-full font-mono uppercase tracking-wider font-bold border"
                  style={{
                    backgroundColor: hasToken ? 'rgba(16, 185, 129, 0.15)' : `${activeColor}15`,
                    borderColor: hasToken ? 'rgba(16, 185, 129, 0.4)' : `${activeColor}30`,
                    color: hasToken ? '#34d399' : activeColor
                  }}
                >
                  {hasToken ? 'Connected' : 'Workspace Sync'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-sans">
                Browse, search, backup and manage your Google Drive files with URFI
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notifications Bar */}
        {errorMsg && (
          <div className="px-5 py-2.5 bg-rose-500/15 border-b border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="flex-1">{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="text-rose-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="px-5 py-2.5 bg-emerald-500/15 border-b border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0 text-emerald-400" />
            <span className="flex-1">{successMsg}</span>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!hasToken ? (
            /* Unauthenticated View: Mandated Google Sign-in Card */
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center max-w-lg mx-auto">
              <div 
                className="w-16 h-16 rounded-3xl flex items-center justify-center border mb-5 shadow-2xl"
                style={{ 
                  backgroundColor: `${activeColor}15`, 
                  borderColor: `${activeColor}40`,
                  color: activeColor 
                }}
              >
                <HardDrive className="w-8 h-8" />
              </div>

              <h3 className="text-xl font-bold text-white mb-2">
                Connect Your Google Drive
              </h3>
              <p className="text-sm text-slate-300 mb-6 leading-relaxed">
                Connect Google Drive with permission to access, browse, search, and backup files directly inside URFI. URFI can also read and summarize documents on command.
              </p>

              {/* Official "Sign in with Google" button as required by Skill */}
              <button
                type="button"
                onClick={handleSignIn}
                disabled={isLoggingIn}
                className="gsi-material-button relative inline-flex items-center justify-center px-6 py-3 rounded-full bg-white text-slate-900 font-semibold text-sm shadow-xl hover:bg-slate-100 hover:shadow-cyan-500/20 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
                </div>
              </button>

              <div className="mt-8 grid grid-cols-3 gap-3 w-full text-left text-xs">
                <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5">
                  <span className="font-semibold text-cyan-300 block mb-1">Browse Files</span>
                  <p className="text-slate-400 text-[11px]">View Docs, Sheets, PDFs, and media in your Drive.</p>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5">
                  <span className="font-semibold text-violet-300 block mb-1">Backup Urfi</span>
                  <p className="text-slate-400 text-[11px]">Sync all your tasks and notes to your Google Drive.</p>
                </div>
                <div className="p-3 rounded-2xl bg-white/[0.03] border border-white/5">
                  <span className="font-semibold text-emerald-300 block mb-1">Safe & Private</span>
                  <p className="text-slate-400 text-[11px]">OAuth token stored safely in memory; never saved to disk.</p>
                </div>
              </div>
            </div>
          ) : (
            /* Authenticated View: Full Drive Explorer */
            <div className="space-y-4">
              {/* Account & Sync Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-white/5">
                <div className="flex items-center gap-3">
                  {currentUser?.photoURL ? (
                    <img 
                      src={currentUser.photoURL} 
                      alt={currentUser.displayName || 'Google User'} 
                      className="w-10 h-10 rounded-full border border-cyan-400/50"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold">
                      {currentUser?.email?.[0]?.toUpperCase() || 'G'}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-2">
                      <span>{currentUser?.displayName || 'Google Account'}</span>
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                        Active
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {currentUser?.email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Backup URFI Data Button */}
                  <button
                    onClick={handleBackupToDrive}
                    disabled={isBackingUp}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold hover:bg-cyan-500/25 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                    title="Export tasks and notes into Google Drive JSON"
                  >
                    <Database className={`w-3.5 h-3.5 ${isBackingUp ? 'animate-spin' : ''}`} />
                    <span>{isBackingUp ? 'Backing up...' : 'Backup URFI to Drive'}</span>
                  </button>

                  {/* Create Quick Note / Doc */}
                  <button
                    onClick={() => setIsCreatingNote(!isCreatingNote)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-300 text-xs font-semibold hover:bg-violet-500/25 active:scale-95 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Doc</span>
                  </button>

                  {/* Upload File to Drive */}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-200 text-xs font-semibold hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileUpload} 
                    className="hidden" 
                  />

                  {/* Sign Out */}
                  <button
                    onClick={handleSignOut}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title="Sign out of Google Drive"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Create Note Accordion */}
              {isCreatingNote && (
                <form 
                  onSubmit={handleCreateQuickNote}
                  className="p-4 rounded-2xl bg-black/40 border border-violet-500/30 space-y-3 animate-fade-in"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-violet-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Create New File in Google Drive
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsCreatingNote(false)}
                      className="text-slate-400 hover:text-white text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={e => setNewNoteTitle(e.target.value)}
                    placeholder="Document Title (e.g., URFI Project Plan)"
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-violet-400"
                    required
                  />
                  <textarea
                    value={newNoteBody}
                    onChange={e => setNewNoteBody(e.target.value)}
                    rows={4}
                    placeholder="Document content..."
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-violet-400"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-violet-500 text-white font-semibold text-xs hover:bg-violet-600 transition-colors"
                    >
                      Save to Google Drive
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Filter Toolbar */}
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                {/* Search Box */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') fetchFiles(searchQuery);
                    }}
                    placeholder="Search Google Drive by name or contents..."
                    className="w-full pl-9 pr-24 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        fetchFiles('');
                      }}
                      className="absolute right-12 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => fetchFiles(searchQuery)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 text-[10px] font-semibold hover:bg-cyan-500/30"
                  >
                    Find
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchFiles(searchQuery)}
                    disabled={isLoadingFiles}
                    className="p-2.5 rounded-2xl bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50"
                    title="Refresh list"
                  >
                    <RefreshCw className={`w-4 h-4 ${isLoadingFiles ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-[11px]">
                {[
                  { id: 'all', label: 'All Files' },
                  { id: 'folder', label: 'Folders' },
                  { id: 'document', label: 'Docs' },
                  { id: 'spreadsheet', label: 'Sheets' },
                  { id: 'presentation', label: 'Slides' },
                  { id: 'pdf', label: 'PDFs' },
                  { id: 'image', label: 'Images' },
                ].map(filter => (
                  <button
                    key={filter.id}
                    onClick={() => setSelectedFilter(filter.id as any)}
                    className={`px-3 py-1 rounded-full whitespace-nowrap transition-all border ${
                      selectedFilter === filter.id
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 font-semibold'
                        : 'bg-white/5 border-white/5 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>

              {/* File List */}
              <div className="border border-white/10 rounded-2xl overflow-hidden bg-black/30 min-h-[260px]">
                {isLoadingFiles ? (
                  <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                    <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mb-3" />
                    <span className="text-xs font-mono">Syncing with Google Drive...</span>
                  </div>
                ) : filteredFiles.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-slate-400 text-center px-4">
                    <HardDrive className="w-10 h-10 text-slate-600 mb-2 stroke-1" />
                    <p className="text-sm font-semibold text-slate-300">No files found</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      {searchQuery ? `No files matching "${searchQuery}".` : 'Your Google Drive is empty or no files match the selected filter.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {filteredFiles.map(file => {
                      const mime = getMimeTypeDetails(file.mimeType);
                      const isFolder = file.mimeType.includes('folder');
                      const dateStr = file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : '';

                      return (
                        <div 
                          key={file.id} 
                          className="flex items-center justify-between p-3.5 hover:bg-white/[0.04] transition-colors group"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${mime.bg} ${mime.color}`}>
                              {isFolder ? <Folder className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-slate-200 truncate group-hover:text-cyan-300 transition-colors">
                                  {file.name}
                                </span>
                                <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono uppercase shrink-0 ${mime.bg} ${mime.color}`}>
                                  {mime.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-slate-500 mt-0.5">
                                <span>{dateStr}</span>
                                {file.size && <span>• {formatBytes(file.size)}</span>}
                                {file.owners?.[0] && (
                                  <span className="truncate hidden sm:inline">• {file.owners[0].displayName}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 ml-3">
                            {/* Ask URFI / Summarize with URFI */}
                            {onAskUrfiAboutFile && !isFolder && (
                              <button
                                onClick={() => {
                                  onAskUrfiAboutFile(file.name, `File Name: ${file.name}\nMIME: ${file.mimeType}\nLink: ${file.webViewLink || ''}`);
                                  onClose();
                                }}
                                className="px-2 py-1 rounded-lg bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 text-[10px] font-mono flex items-center gap-1 transition-colors"
                                title="Ask URFI to summarize or chat about this file"
                              >
                                <Sparkles className="w-3 h-3 text-cyan-400" />
                                <span className="hidden sm:inline">Ask URFI</span>
                              </button>
                            )}

                            {/* Open in Google Drive Link */}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors"
                                title="Open in Google Drive"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}

                            {/* Delete File Button (triggers confirmation dialog) */}
                            <button
                              onClick={() => setFileToDelete(file)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                              title="Delete from Google Drive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 bg-white/[0.01] flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5 text-[11px]">
            <CloudCheck className="w-4 h-4 text-emerald-400" />
            <span>Google Drive Workspace Integration active</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* MANDATORY EXPLICIT USER CONFIRMATION MODAL FOR DESTRUCTIVE OPERATIONS */}
        {fileToDelete && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
            <div className="max-w-md w-full bg-[#120f18] border border-rose-500/40 rounded-3xl p-5 shadow-2xl text-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-4 border border-rose-500/30">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-white text-center mb-1">
                Confirm Deletion from Google Drive
              </h4>
              <p className="text-xs text-slate-300 text-center mb-4 leading-relaxed">
                Are you sure you want to permanently delete <strong className="text-rose-300 font-mono">"{fileToDelete.name}"</strong> from your Google Drive?
              </p>
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 text-[11px] text-slate-400 space-y-1 mb-5">
                <div><strong>File:</strong> {fileToDelete.name}</div>
                <div><strong>Type:</strong> {fileToDelete.mimeType}</div>
                {fileToDelete.size && <div><strong>Size:</strong> {formatBytes(fileToDelete.size)}</div>}
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFileToDelete(null)}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteFile}
                  disabled={isDeleting}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeleting ? 'Deleting...' : 'Delete File'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GoogleDriveModal;
