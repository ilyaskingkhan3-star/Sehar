import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Globe, 
  ExternalLink, 
  Sparkles, 
  FileText, 
  Brain, 
  Clock, 
  ArrowRight, 
  X,
  Volume2,
  VolumeX,
  CheckCircle2,
  BookOpen
} from 'lucide-react';
import { UserProfile, GroundingSource, Note } from '../types';
import { askGemini } from '../services/geminiService';
import { getStoredNotes } from '../services/storage';
import { speakText, stopSpeaking, subscribeToSpeakingStatus } from '../services/speechService';
import Logo from './Logo';

interface SearchScreenProps {
  profile: UserProfile;
  onNavigateToChatWithQuery: (query: string) => void;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({
  profile,
  onNavigateToChatWithQuery,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'web' | 'ai' | 'files'>('all');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<{ 
    text: string; 
    sources?: GroundingSource[];
    matchedNotes?: Note[];
  } | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('urfi_recent_searches');
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return [
      'Latest AI breakthroughs and generative agents',
      'Pakistan tech startup updates and IT exports',
      'Quantum computing vs Artificial Intelligence',
    ];
  });
  const [isSpeakingResult, setIsSpeakingResult] = useState(false);

  useEffect(() => {
    const unsub = subscribeToSpeakingStatus((speaking) => {
      setIsSpeakingResult(speaking);
    });
    return () => {
      unsub();
      stopSpeaking();
    };
  }, []);

  const saveRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const updated = [trimmed, ...recentSearches.filter(s => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
    setRecentSearches(updated);
    try {
      localStorage.setItem('urfi_recent_searches', JSON.stringify(updated));
    } catch (_) {}
  };

  const handleSearch = async (queryToRun?: string) => {
    const q = (queryToRun !== undefined ? queryToRun : searchQuery).trim();
    if (!q || isSearching) return;

    setIsSearching(true);
    setSearchResult(null);
    saveRecentSearch(q);

    // Search local notes for user-provided files matching
    const notes = getStoredNotes();
    const queryLower = q.toLowerCase();
    const matchedNotes = notes.filter(n => 
      n.title.toLowerCase().includes(queryLower) || n.content.toLowerCase().includes(queryLower)
    );

    try {
      const res = await askGemini({
        prompt: `Conduct a real-time web search and give a structured, factual answer for "${q}". Detail key facts, background, and practical takeaways for ${profile.name}.`,
        profile,
        useSearch: true,
      });

      setSearchResult({
        text: res.text,
        sources: res.sources,
        matchedNotes: matchedNotes.length > 0 ? matchedNotes : undefined,
      });
    } catch (err) {
      setSearchResult({
        text: 'Search query encountered a connection delay. Please retry or refine your query.',
        matchedNotes: matchedNotes.length > 0 ? matchedNotes : undefined,
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleToggleSpeak = () => {
    if (isSpeakingResult) {
      stopSpeaking();
      setIsSpeakingResult(false);
    } else if (searchResult?.text) {
      setIsSpeakingResult(true);
      speakText(searchResult.text, profile.language, profile.voice, profile.speechRate || 1.0, () => {
        setIsSpeakingResult(false);
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-4xl mx-auto w-full pb-28 pt-3 px-4 sm:px-6 relative select-none">
      {/* Header */}
      <header className="flex items-center justify-between py-2 px-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg mb-4">
        <div className="flex items-center gap-2.5">
          <Logo size={32} />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm sm:text-base font-bold text-white tracking-wider font-sans">
                SEARCH <span className="text-[#00E5FF]">ENGINE</span>
              </h1>
              <span className="px-1.5 py-0.2 rounded text-[8.5px] font-mono font-bold bg-[#00BFFF]/15 text-[#00E5FF] border border-[#00BFFF]/30">
                MULTI-SOURCE
              </span>
            </div>
            <p className="text-[9px] text-[#9AA4B2] font-mono">
              Live Web Grounding • AI Knowledge • User Vault
            </p>
          </div>
        </div>
      </header>

      {/* Search Input Box */}
      <form 
        onSubmit={(e) => { e.preventDefault(); handleSearch(); }}
        className="relative flex items-center mb-3"
      >
        <Search className="absolute left-4 w-5 h-5 text-[#00E5FF]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search live web, AI intelligence, or saved user notes..."
          className="w-full pl-12 pr-28 py-3.5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/30 focus:border-[#00E5FF] text-xs sm:text-sm text-white placeholder:text-[#9AA4B2]/70 outline-none shadow-xl transition-all font-sans"
        />

        <div className="absolute right-2 flex items-center gap-1">
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="submit"
            disabled={!searchQuery.trim() || isSearching}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_12px_rgba(0,191,255,0.4)] disabled:opacity-40 cursor-pointer active:scale-95"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      {/* Categories Bar */}
      <div className="flex items-center gap-1.5 p-1 bg-white/[0.03] rounded-2xl border border-white/5 mb-4 overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: 'All Sources', icon: Sparkles },
          { id: 'web', label: 'Fresh Web', icon: Globe },
          { id: 'ai', label: 'AI Knowledge', icon: Brain },
          { id: 'files', label: 'User Notes & Files', icon: FileText },
        ].map(cat => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-[#00BFFF]/20 text-[#00E5FF] border border-[#00BFFF]/30 shadow-sm'
                  : 'text-[#9AA4B2] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Recent Searches Chips */}
      {recentSearches.length > 0 && !searchResult && (
        <div className="mb-4 p-3 rounded-2xl bg-[#0B1020]/60 border border-white/5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#9AA4B2] font-bold">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#00E5FF]" />
              Recent Searches
            </span>
            <button 
              onClick={() => { setRecentSearches([]); localStorage.removeItem('urfi_recent_searches'); }}
              className="text-slate-500 hover:text-rose-400"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recentSearches.map((query, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => { setSearchQuery(query); handleSearch(query); }}
                className="px-2.5 py-1 rounded-xl bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/30 text-xs font-sans text-slate-200 transition-all cursor-pointer"
              >
                {query}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Results Area with Multi-Source Distinction */}
      {searchResult && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* 1. Fresh Web Information Card */}
          {(selectedCategory === 'all' || selectedCategory === 'web') && (
            <section className="p-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/30 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-2">
                  <div className="p-1 rounded-lg bg-[#00BFFF]/15 text-[#00E5FF]">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                      FRESH WEB INFORMATION
                    </h3>
                    <p className="text-[9px] text-slate-400 font-mono">
                      Real-time Google Grounding Verification
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleSpeak}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-[#00E5FF] transition-colors"
                  title="Read aloud"
                >
                  {isSpeakingResult ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              <div className="text-xs sm:text-sm text-slate-100 font-sans leading-relaxed whitespace-pre-wrap">
                {searchResult.text}
              </div>

              {/* Verified Web Sources Links */}
              {searchResult.sources && searchResult.sources.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <span className="text-[10px] font-mono uppercase text-[#9AA4B2] font-bold block">
                    Verified Source References:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {searchResult.sources.map((src, idx) => (
                      <a
                        key={idx}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-[#00BFFF]/20 border border-white/10 hover:border-[#00BFFF]/40 text-xs font-mono text-[#00E5FF] transition-all group"
                      >
                        <ExternalLink className="w-3 h-3 group-hover:scale-110" />
                        <span className="truncate max-w-[200px]">{src.title || src.uri}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigateToChatWithQuery(`Regarding "${searchQuery}": ${searchResult.text.slice(0, 200)}... Explain further.`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00BFFF]/15 hover:bg-[#00BFFF]/25 text-[#00E5FF] border border-[#00BFFF]/30 text-xs font-mono font-bold transition-all cursor-pointer"
                >
                  <span>Open in Chat & Analyze</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </section>
          )}

          {/* 2. User-Provided Files & Notes Card */}
          {(selectedCategory === 'all' || selectedCategory === 'files') && searchResult.matchedNotes && (
            <section className="p-4 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-amber-500/30 shadow-xl space-y-3">
              <div className="flex items-center gap-2 border-b border-white/10 pb-2">
                <div className="p-1 rounded-lg bg-amber-500/15 text-amber-400">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                    USER-PROVIDED NOTES & FILES
                  </h3>
                  <p className="text-[9px] text-slate-400 font-mono">
                    Found {searchResult.matchedNotes.length} matching document(s) in personal vault
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {searchResult.matchedNotes.map(n => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-950/70 border border-white/5 space-y-1">
                    <h4 className="text-xs font-bold text-white font-sans">{n.title}</h4>
                    <p className="text-xs text-slate-300 font-sans line-clamp-2">{n.content}</p>
                    <span className="text-[9px] font-mono text-amber-400">Category: {n.category}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchScreen;
