import React, { useState, useMemo } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Edit3, 
  Search, 
  Pin, 
  Sparkles, 
  Save, 
  X, 
  Copy, 
  Check, 
  Download, 
  FileCode, 
  Tag, 
  Tags, 
  Briefcase, 
  Lightbulb, 
  User as UserIcon, 
  Folder, 
  Filter,
  CheckCircle2
} from 'lucide-react';
import { Note, UserProfile } from '../types';
import { askGemini } from '../services/geminiService';
import { 
  downloadFile, 
  generateBackupJson, 
  generateBackupPlainText, 
  generateSingleNotePlainText 
} from '../services/backupService';

interface NotesViewProps {
  profile?: UserProfile;
  notes: Note[];
  onNotesChange: (notes: Note[]) => void;
  onClose?: () => void;
  activeThemeColor?: string;
}

const DEFAULT_PROFILE: UserProfile = {
  name: 'Ilyas',
  language: 'ur',
  voice: 'Kore',
  theme: 'urfi-futuristic',
  favoriteTopics: [],
};

// Preset primary categories with bilingual labels and styling
export interface CategoryPreset {
  id: string;
  name: string;
  urduName: string;
  romanName: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  badgeBg: string;
  textColor: string;
  borderColor: string;
}

const PRIMARY_CATEGORIES: CategoryPreset[] = [
  {
    id: 'Work',
    name: 'Work',
    urduName: 'کام',
    romanName: 'Work',
    icon: Briefcase,
    colorClass: 'text-sky-400',
    badgeBg: 'bg-sky-500/15',
    textColor: 'text-sky-300',
    borderColor: 'border-sky-500/40',
  },
  {
    id: 'Ideas',
    name: 'Ideas',
    urduName: 'خیالات',
    romanName: 'Ideas',
    icon: Lightbulb,
    colorClass: 'text-amber-400',
    badgeBg: 'bg-amber-500/15',
    textColor: 'text-amber-300',
    borderColor: 'border-amber-500/40',
  },
  {
    id: 'Personal',
    name: 'Personal',
    urduName: 'ذاتی',
    romanName: 'Personal',
    icon: UserIcon,
    colorClass: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/15',
    textColor: 'text-emerald-300',
    borderColor: 'border-emerald-500/40',
  },
];

const SUGGESTED_TAGS = [
  'Work',
  'Ideas',
  'Personal',
  'Urgent',
  'Project',
  'Study',
  'Brainstorm',
  'Finance',
];

export const NotesView: React.FC<NotesViewProps> = ({
  profile = DEFAULT_PROFILE,
  notes,
  onNotesChange,
  onClose,
  activeThemeColor,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<string>('ALL');
  
  // Editor state
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Personal');
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  
  // UI states
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [downloadFeedback, setDownloadFeedback] = useState<string | null>(null);

  const isUrdu = profile.language === 'ur';

  // Helper to normalize category/tag for matching
  const normalize = (text?: string) => (text || '').toLowerCase().trim();

  // Matcher for notes vs filter
  const doesNoteMatchFilter = (note: Note, filter: string) => {
    if (filter === 'ALL') return true;
    const f = normalize(filter);
    const cat = normalize(note.category);
    const noteTags = (note.tags || []).map(normalize);

    if (cat === f || noteTags.includes(f)) return true;

    // Bilingual equivalence matching
    if (f === 'work' && (cat === 'کام' || noteTags.includes('کام'))) return true;
    if (f === 'personal' && (cat === 'ذاتی' || noteTags.includes('ذاتی'))) return true;
    if (f === 'ideas' && (cat === 'خیالات' || noteTags.includes('خیالات'))) return true;

    if (f === 'کام' && (cat === 'work' || noteTags.includes('work'))) return true;
    if (f === 'ذاتی' && (cat === 'personal' || noteTags.includes('personal'))) return true;
    if (f === 'خیالات' && (cat === 'ideas' || noteTags.includes('ideas'))) return true;

    return false;
  };

  // Compute category/tag count statistics across notes
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: notes.length };
    
    PRIMARY_CATEGORIES.forEach((pc) => {
      counts[pc.id] = notes.filter((n) => doesNoteMatchFilter(n, pc.id)).length;
    });

    // Also collect custom categories or tags present on notes
    notes.forEach((n) => {
      if (n.category) {
        const catNorm = n.category.trim();
        const matchedPreset = PRIMARY_CATEGORIES.find(
          (p) => normalize(p.id) === normalize(catNorm) || normalize(p.urduName) === normalize(catNorm)
        );
        if (!matchedPreset && catNorm) {
          counts[catNorm] = (counts[catNorm] || 0) + 1;
        }
      }
      if (n.tags && Array.isArray(n.tags)) {
        n.tags.forEach((tag) => {
          const tagTrim = tag.trim();
          const matchedPreset = PRIMARY_CATEGORIES.find(
            (p) => normalize(p.id) === normalize(tagTrim) || normalize(p.urduName) === normalize(tagTrim)
          );
          if (!matchedPreset && tagTrim && !counts[tagTrim]) {
            // Count notes having this custom tag
            counts[tagTrim] = notes.filter((item) =>
              (item.tags || []).some((t) => normalize(t) === normalize(tagTrim)) ||
              normalize(item.category) === normalize(tagTrim)
            ).length;
          }
        } );
      }
    });

    return counts;
  }, [notes]);

  // List of extra dynamic tags/categories from user's notes
  const dynamicFilters = useMemo(() => {
    const extra = Object.keys(categoryCounts).filter(
      (k) => k !== 'ALL' && !PRIMARY_CATEGORIES.some((p) => p.id === k)
    );
    return extra;
  }, [categoryCounts]);

  // Downloads
  const handleDownloadAllTxt = () => {
    if (notes.length === 0) return;
    const txt = generateBackupPlainText(notes, [], { includeNotes: true, includeTasks: false });
    const d = new Date().toISOString().split('T')[0];
    const fileName = `urfi_notes_${d}.txt`;
    downloadFile(txt, fileName, 'text/plain;charset=utf-8');
    setDownloadFeedback(isUrdu ? `تمام نوٹس TXT فائل کے طور پر ڈاؤنلوڈ ہو گئے (${notes.length})` : `Downloaded ${notes.length} notes as TXT`);
    setTimeout(() => setDownloadFeedback(null), 3500);
  };

  const handleDownloadSingleNoteTxt = (note: Note) => {
    const txt = generateSingleNotePlainText(note);
    const d = new Date().toISOString().split('T')[0];
    const safeTitle = (note.title || 'note').replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_').slice(0, 25);
    const fileName = `${safeTitle}_${d}.txt`;
    downloadFile(txt, fileName, 'text/plain;charset=utf-8');
    setDownloadFeedback(isUrdu ? `نوٹ "${note.title}" TXT فائل کی صورت میں ڈاؤنلوڈ ہو گیا` : `Downloaded "${note.title}" as TXT`);
    setTimeout(() => setDownloadFeedback(null), 3500);
  };

  const handleDownloadCurrentNoteTxt = () => {
    if (!title.trim() && !content.trim()) return;
    const tempNote: Note = {
      id: editingNote ? editingNote.id : `note-${Date.now()}`,
      title: title.trim() || (isUrdu ? 'نیا نوٹ' : 'New Note'),
      content: content.trim(),
      category: category || (isUrdu ? 'عمومی' : 'General'),
      tags: tags.length > 0 ? tags : undefined,
      createdAt: editingNote ? editingNote.createdAt : Date.now(),
      updatedAt: Date.now(),
    };
    handleDownloadSingleNoteTxt(tempNote);
  };

  // Editor actions
  const handleStartCreate = () => {
    setEditingNote(null);
    setTitle('');
    setContent('');
    const defaultCat = selectedFilter !== 'ALL' && PRIMARY_CATEGORIES.some((p) => p.id === selectedFilter)
      ? selectedFilter
      : 'Personal';
    setCategory(defaultCat);
    setTags([defaultCat]);
    setNewTagInput('');
    setIsCreating(true);
  };

  const handleStartEdit = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title);
    setContent(note.content);
    setCategory(note.category || 'Personal');
    setTags(note.tags && note.tags.length > 0 ? [...note.tags] : [note.category || 'Personal']);
    setNewTagInput('');
    setIsCreating(true);
  };

  // Tag manipulation
  const handleAddTag = (tagToAdd?: string) => {
    const raw = tagToAdd !== undefined ? tagToAdd : newTagInput;
    if (!raw) return;

    // Support comma-separated tags
    const splitted = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    setTags((prev) => {
      const merged = [...prev];
      splitted.forEach((item) => {
        if (!merged.some((existing) => normalize(existing) === normalize(item))) {
          merged.push(item);
        }
      });
      return merged;
    });

    if (tagToAdd === undefined) {
      setNewTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => normalize(t) !== normalize(tagToRemove)));
  };

  const handleTogglePresetTag = (preset: string) => {
    const exists = tags.some((t) => normalize(t) === normalize(preset));
    if (exists) {
      handleRemoveTag(preset);
    } else {
      handleAddTag(preset);
    }
  };

  const handleSave = () => {
    if (!title.trim() && !content.trim()) return;

    // Clean and deduplicate tags
    const cleanTags = Array.from(
      new Set(
        [...tags, category]
          .map((t) => t.trim())
          .filter((t) => t.length > 0)
      )
    );

    if (editingNote) {
      const updated = notes.map((n) =>
        n.id === editingNote.id
          ? {
              ...n,
              title: title.trim() || 'Untitled Note',
              content: content.trim(),
              category: category.trim() || 'General',
              tags: cleanTags,
              updatedAt: Date.now(),
            }
          : n
      );
      onNotesChange(updated);
    } else {
      const newNote: Note = {
        id: `note-${Date.now()}`,
        title: title.trim() || (isUrdu ? 'نیا نوٹ' : 'New Note'),
        content: content.trim(),
        category: category.trim() || 'Personal',
        tags: cleanTags,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      onNotesChange([newNote, ...notes]);
    }

    setIsCreating(false);
    setEditingNote(null);
  };

  const handleDelete = (id: string) => {
    onNotesChange(notes.filter((n) => n.id !== id));
  };

  const handleTogglePin = (id: string) => {
    onNotesChange(
      notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  };

  const handleAiPolish = async () => {
    if (!content.trim() || isAiProcessing) return;
    setIsAiProcessing(true);
    try {
      const prompt = `Please organize, format, and enhance this note clearly while preserving its core meaning:\n\nTitle: ${title}\n\nContent:\n${content}`;
      const res = await askGemini({
        prompt,
        profile,
      });
      setContent(res.text);
    } catch (e) {
      console.error(e);
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleCopy = (n: Note) => {
    const tagsStr = n.tags && n.tags.length > 0 ? `\nTags: ${n.tags.map((t) => `#${t}`).join(' ')}` : '';
    navigator.clipboard.writeText(`${n.title}\nCategory: ${n.category}${tagsStr}\n\n${n.content}`);
    setCopiedId(n.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filter notes by both Category/Tag filter AND Search query
  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      // 1. Check category / tag filter
      if (!doesNoteMatchFilter(n, selectedFilter)) {
        return false;
      }

      // 2. Check search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = (n.title || '').toLowerCase().includes(q);
        const inContent = (n.content || '').toLowerCase().includes(q);
        const inCat = (n.category || '').toLowerCase().includes(q);
        const inTags = (n.tags || []).some((t) => t.toLowerCase().includes(q));
        return inTitle || inContent || inCat || inTags;
      }

      return true;
    });
  }, [notes, selectedFilter, searchQuery]);

  // Color helper for badges
  const getCategoryTheme = (catName?: string) => {
    const norm = normalize(catName);
    const found = PRIMARY_CATEGORIES.find(
      (p) => normalize(p.id) === norm || normalize(p.urduName) === norm
    );
    if (found) return found;

    return {
      id: catName || 'General',
      name: catName || 'General',
      urduName: catName || 'عمومی',
      romanName: catName || 'General',
      icon: Folder,
      colorClass: 'text-cyan-400',
      badgeBg: 'bg-cyan-500/15',
      textColor: 'text-cyan-300',
      borderColor: 'border-cyan-500/30',
    };
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-4 space-y-5">
      {/* Toast Feedback for Download */}
      {downloadFeedback && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{downloadFeedback}</span>
          </div>
          <button 
            type="button"
            onClick={() => setDownloadFeedback(null)} 
            className="p-1 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Header Bar: Search, Download, Export, and Create Note */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isUrdu ? 'نوٹس یا ٹیگز تلاش کریں...' : 'Search notes or tags...'}
            className="w-full glass-panel px-3 py-2 pl-9 text-xs rounded-full border border-[var(--theme-border-subtle)] text-white placeholder:text-slate-500 outline-none focus:border-[var(--theme-primary)]"
          />
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap justify-end">
          {/* Download as TXT Button */}
          <button
            type="button"
            id="download-notes-txt-btn"
            onClick={handleDownloadAllTxt}
            disabled={notes.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full font-mono text-xs text-emerald-300 hover:text-emerald-100 bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-500/40 hover:border-emerald-400 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm active:scale-95"
            title={isUrdu ? 'تمام نوٹس بطور TXT فائل ڈاؤنلوڈ کریں' : 'Download all notes as TXT file to device'}
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-semibold whitespace-nowrap">Download TXT</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full font-mono text-xs text-slate-300 hover:text-white bg-slate-900/60 border border-white/10 hover:border-white/20 transition-all cursor-pointer"
              title="Export Notes as JSON or Text"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Export</span>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-10 z-30 bg-slate-900 border border-cyan-500/30 rounded-2xl p-2 shadow-2xl space-y-1 min-w-[170px] animate-in fade-in zoom-in-95 font-mono text-xs">
                <div className="text-[9px] text-cyan-400 uppercase px-2 py-0.5 font-bold">
                  Export {notes.length} Notes:
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const json = generateBackupJson(notes, []);
                    const d = new Date().toISOString().split('T')[0];
                    downloadFile(json, `urfi_notes_${d}.json`, 'application/json');
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <FileCode className="w-3.5 h-3.5 text-cyan-400" />
                  <span>JSON File (.json)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = generateBackupPlainText(notes, [], { includeNotes: true, includeTasks: false });
                    const d = new Date().toISOString().split('T')[0];
                    downloadFile(txt, `urfi_notes_${d}.txt`, 'text/plain');
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-400" />
                  <span>Plain Text (.txt)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const txt = generateBackupPlainText(notes, [], { includeNotes: true, includeTasks: false });
                    navigator.clipboard.writeText(txt);
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy to Clipboard</span>
                </button>
              </div>
            )}
          </div>

          {/* Create Note Button */}
          <button
            id="notes-create-btn"
            onClick={handleStartCreate}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-full font-semibold text-xs text-slate-950 transition-all active:scale-95 shadow-lg cursor-pointer"
            style={{
              backgroundColor: 'var(--theme-primary)',
              boxShadow: '0 0 15px var(--theme-glow)',
            }}
          >
            <Plus className="w-4 h-4" />
            <span>{isUrdu ? 'نیا نوٹ بنائیں' : 'Create Note'}</span>
          </button>
        </div>
      </div>

      {/* Category & Tag Filter Buttons Section */}
      <div className="p-3 sm:p-4 rounded-2xl glass-panel border border-[var(--theme-border-subtle)] space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-medium">
            <Filter className="w-3.5 h-3.5 text-[var(--theme-primary)]" />
            <span className="font-mono uppercase tracking-wider text-[11px] text-slate-400">
              {isUrdu ? 'زمرہ کے لحاظ سے فلٹر کریں:' : 'Filter by Category / Tag:'}
            </span>
          </div>
          {selectedFilter !== 'ALL' && (
            <button
              onClick={() => setSelectedFilter('ALL')}
              className="text-[10px] font-mono text-[var(--theme-primary)] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>{isUrdu ? 'تمام دکھائیں' : 'Clear Filter'}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-wrap sm:flex-nowrap">
          {/* ALL Button */}
          <button
            type="button"
            onClick={() => setSelectedFilter('ALL')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium text-xs transition-all cursor-pointer whitespace-nowrap ${
              selectedFilter === 'ALL'
                ? 'bg-white/20 text-white border border-white/40 shadow-sm shadow-white/10'
                : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10 border border-white/5'
            }`}
          >
            <Folder className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'تمام نوٹس' : 'All Notes'}</span>
            <span className="ml-1 text-[10px] px-1.5 py-0.2 rounded-md bg-white/10 font-mono text-slate-300">
              {categoryCounts['ALL'] || 0}
            </span>
          </button>

          {/* Primary Preset Filters: Work, Ideas, Personal */}
          {PRIMARY_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedFilter === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedFilter(isSelected ? 'ALL' : cat.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium text-xs transition-all cursor-pointer whitespace-nowrap border ${
                  isSelected
                    ? `${cat.badgeBg} ${cat.textColor} ${cat.borderColor} shadow-md ring-1 ring-white/10`
                    : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10 border-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${cat.colorClass}`} />
                <span>{isUrdu ? `${cat.name} (${cat.urduName})` : cat.name}</span>
                <span className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                  isSelected ? 'bg-white/20 text-white font-bold' : 'bg-white/10 text-slate-400'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}

          {/* Dynamic user tags/categories */}
          {dynamicFilters.map((dynFilter) => {
            const isSelected = selectedFilter === dynFilter;
            const count = categoryCounts[dynFilter] || 0;
            return (
              <button
                key={dynFilter}
                type="button"
                onClick={() => setSelectedFilter(isSelected ? 'ALL' : dynFilter)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium text-xs transition-all cursor-pointer whitespace-nowrap border ${
                  isSelected
                    ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-md ring-1 ring-white/10'
                    : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10 border-white/5'
                }`}
              >
                <Tag className="w-3.5 h-3.5 text-purple-400" />
                <span>#{dynFilter}</span>
                <span className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                  isSelected ? 'bg-white/20 text-white font-bold' : 'bg-white/10 text-slate-400'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editor Modal / Panel with Tagging System */}
      {isCreating && (
        <div className="p-5 sm:p-6 rounded-3xl glass-panel border border-[var(--theme-primary)] shadow-2xl space-y-4 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div 
                className="w-2.5 h-2.5 rounded-full" 
                style={{ backgroundColor: 'var(--theme-primary)' }}
              />
              <h3 className="text-sm font-mono uppercase tracking-widest text-[var(--theme-primary)] font-bold">
                {editingNote ? (isUrdu ? 'نوٹ میں ترمیم' : 'Edit Note & Tags') : (isUrdu ? 'نیا نوٹ اور لیبلز' : 'New Note & Tags')}
              </h3>
            </div>
            <button
              onClick={() => setIsCreating(false)}
              className="p-1 text-slate-400 hover:text-white rounded-full hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Title */}
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isUrdu ? 'عنوان (Title)...' : 'Note Title...'}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-slate-500 outline-none focus:border-[var(--theme-primary)]"
            />

            {/* Note Content */}
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={isUrdu ? 'نوٹ کی تفصیل لکھیں...' : 'Write your note here...'}
              rows={6}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-sm text-slate-200 placeholder:text-slate-500 outline-none focus:border-[var(--theme-primary)] resize-none font-sans leading-relaxed"
            />

            {/* Category Selection Section */}
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-slate-400 font-semibold flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5 text-[var(--theme-primary)]" />
                  <span>{isUrdu ? 'بنیادی زمرہ (Primary Category):' : 'Primary Category:'}</span>
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {category}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {PRIMARY_CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = normalize(category) === normalize(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategory(cat.id);
                        if (!tags.some((t) => normalize(t) === normalize(cat.id))) {
                          setTags([...tags, cat.id]);
                        }
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                        isSelected
                          ? `${cat.badgeBg} ${cat.textColor} ${cat.borderColor} ring-1 ring-white/20 font-bold`
                          : 'bg-white/5 text-slate-400 hover:text-white border-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{cat.name}</span>
                      {isSelected && <CheckCircle2 className="w-3 h-3 text-emerald-400 ml-0.5" />}
                    </button>
                  );
                })}

                {/* Custom category input */}
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Custom category..."
                    className="bg-white/5 border border-white/10 rounded-xl px-2.5 py-1 text-xs text-slate-300 outline-none w-32 focus:border-[var(--theme-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Tagging System Section */}
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-slate-400 font-semibold flex items-center gap-1.5">
                  <Tags className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{isUrdu ? 'لیبلز اور ٹیگز (Tags & Labels):' : 'Labels & Tags:'}</span>
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {tags.length} {tags.length === 1 ? 'tag' : 'tags'}
                </span>
              </div>

              {/* Active Tag Chips */}
              <div className="flex items-center gap-1.5 flex-wrap min-h-[28px]">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-mono"
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="hover:text-red-400 rounded transition-colors p-0.5"
                      title="Remove tag"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {tags.length === 0 && (
                  <span className="text-xs text-slate-500 italic">
                    {isUrdu ? 'کوئی ٹیگ شامل نہیں ہے۔ نیچے سے منتخب کریں یا نیا لکھیں۔' : 'No tags added yet. Pick suggested tags below or add your own.'}
                  </span>
                )}
              </div>

              {/* Tag Input Field */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder={isUrdu ? 'نیا ٹیگ لکھیں اور Enter دبائیں (مثلاً Work, Ideas, Client)...' : 'Type a tag and press Enter (e.g. Work, Ideas, Finance)...'}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                  />
                  <Tag className="w-3 h-3 absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                </div>
                <button
                  type="button"
                  onClick={() => handleAddTag()}
                  disabled={!newTagInput.trim()}
                  className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-mono disabled:opacity-40 transition-all cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Tag</span>
                </button>
              </div>

              {/* Quick Preset Tag Suggestions */}
              <div className="space-y-1.5 pt-1 border-t border-white/5">
                <span className="text-[10px] uppercase font-mono text-slate-500">
                  {isUrdu ? 'تیز تجاویز (Quick Suggestions):' : 'Suggested Tags:'}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {SUGGESTED_TAGS.map((sug) => {
                    const isActive = tags.some((t) => normalize(t) === normalize(sug));
                    return (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => handleTogglePresetTag(sug)}
                        className={`text-[11px] px-2.5 py-0.5 rounded-lg border font-mono transition-all cursor-pointer flex items-center gap-1 ${
                          isActive
                            ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200 font-semibold'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        <span>{isActive ? '✓' : '+'}</span>
                        <span>{sug}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCurrentNoteTxt}
                  disabled={!title.trim() && !content.trim()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/20 text-xs font-medium transition-all disabled:opacity-40 cursor-pointer"
                  title="Download as TXT"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Download as TXT</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleAiPolish}
                  disabled={!content.trim() || isAiProcessing}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/30 hover:bg-purple-500/30 text-xs font-medium transition-all disabled:opacity-50 cursor-pointer"
                  title="Enhance with AI"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isAiProcessing ? 'animate-spin' : ''}`} />
                  <span>{isUrdu ? 'AI بہتر کرے' : 'AI Polish'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-xs text-slate-950 transition-all cursor-pointer shadow-lg active:scale-95"
                  style={{
                    backgroundColor: 'var(--theme-primary)',
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isUrdu ? 'محفوظ کریں' : 'Save Note'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Filter Summary Banner if filter is active */}
      {selectedFilter !== 'ALL' && (
        <div className="flex items-center justify-between px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300">
          <div className="flex items-center gap-2">
            <span>Showing category:</span>
            <span className="font-bold text-[var(--theme-primary)]">
              {selectedFilter}
            </span>
            <span className="text-slate-400">({filteredNotes.length} notes)</span>
          </div>
          <button
            onClick={() => setSelectedFilter('ALL')}
            className="text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
          >
            Show All
          </button>
        </div>
      )}

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredNotes.map((note) => {
          const catTheme = getCategoryTheme(note.category);
          const CatIcon = catTheme.icon;

          return (
            <div
              key={note.id}
              className={`p-5 rounded-3xl glass-panel border transition-all flex flex-col justify-between space-y-3 relative group ${
                note.pinned ? 'border-[var(--theme-primary)]/50 shadow-lg' : 'border-[var(--theme-border-subtle)] hover:border-[var(--theme-border)]'
              }`}
            >
              <div className="space-y-2.5">
                {/* Header: Category Badge & Card Actions */}
                <div className="flex items-center justify-between gap-2">
                  {/* Category Badge - Clickable to filter */}
                  <button
                    type="button"
                    onClick={() => setSelectedFilter(note.category)}
                    className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase px-2.5 py-1 rounded-lg ${catTheme.badgeBg} ${catTheme.textColor} border ${catTheme.borderColor} font-semibold hover:opacity-80 transition-all cursor-pointer`}
                    title={`Click to filter by ${note.category}`}
                  >
                    <CatIcon className="w-3 h-3" />
                    <span>{note.category}</span>
                  </button>

                  <div className="flex items-center gap-1 text-slate-400">
                    <button
                      onClick={() => handleDownloadSingleNoteTxt(note)}
                      className="p-1 hover:text-emerald-400 transition-colors cursor-pointer"
                      title={isUrdu ? 'TXT کے طور پر ڈاؤنلوڈ کریں' : 'Download as TXT'}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleTogglePin(note.id)}
                      className={`p-1 hover:text-[var(--theme-primary)] transition-colors cursor-pointer ${
                        note.pinned ? 'text-[var(--theme-primary)]' : ''
                      }`}
                      title={note.pinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleStartEdit(note)}
                      className="p-1 hover:text-white transition-colors cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(note.id)}
                      className="p-1 hover:text-red-400 transition-colors cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Title */}
                <h4 className="text-base font-bold text-white leading-snug">{note.title}</h4>
                
                {/* Content */}
                <p className="text-xs text-slate-300/90 whitespace-pre-wrap line-clamp-4 font-sans leading-relaxed">
                  {note.content}
                </p>

                {/* Tags / Labels Row */}
                {note.tags && note.tags.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {note.tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setSelectedFilter(t)}
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-md transition-all cursor-pointer border ${
                          selectedFilter.toLowerCase() === t.toLowerCase()
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold shadow-sm'
                            : 'bg-white/5 border-white/10 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/30'
                        }`}
                        title={`Filter by tag #${t}`}
                      >
                        #{t}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer: Date and Copy */}
              <div className="flex items-center justify-between pt-2.5 border-t border-white/5 text-[11px] text-slate-400">
                <span>{new Date(note.updatedAt || note.createdAt || Date.now()).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                <button
                  onClick={() => handleCopy(note)}
                  className="hover:text-[var(--theme-primary)] transition-colors cursor-pointer flex items-center gap-1"
                  title="Copy Note Text"
                >
                  {copiedId === note.id ? (
                    <span className="text-emerald-400 flex items-center gap-1 text-[10px] font-mono">
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </span>
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredNotes.length === 0 && (
        <div className="p-12 text-center text-slate-400 glass-panel rounded-3xl border border-[var(--theme-border-subtle)] space-y-3">
          <FileText className="w-8 h-8 mx-auto text-slate-500" />
          <p className="text-sm font-medium text-slate-300">
            {selectedFilter !== 'ALL'
              ? (isUrdu 
                  ? `اس زمرے "${selectedFilter}" میں کوئی نوٹ نہیں ملا۔` 
                  : `No notes found under category "${selectedFilter}".`)
              : (isUrdu 
                  ? 'کوئی نوٹ موجود نہیں ہے۔ اوپر والے بٹن سے نیا نوٹ شامل کریں۔' 
                  : 'No notes found. Create your first note above!')}
          </p>
          {selectedFilter !== 'ALL' ? (
            <button
              onClick={() => setSelectedFilter('ALL')}
              className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-mono transition-all cursor-pointer"
            >
              {isUrdu ? 'تمام نوٹس دکھائیں' : 'View All Notes'}
            </button>
          ) : (
            <button
              onClick={handleStartCreate}
              className="px-4 py-2 rounded-full font-semibold text-xs text-slate-950 transition-all cursor-pointer shadow-md"
              style={{ backgroundColor: 'var(--theme-primary)' }}
            >
              <Plus className="w-3.5 h-3.5 inline mr-1" />
              <span>{isUrdu ? 'نیا نوٹ بنائیں' : 'Create Note'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default NotesView;
