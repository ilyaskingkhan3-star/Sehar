import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Cpu,
  ExternalLink,
  Flag,
  Globe,
  RefreshCw,
  Search,
  Share2,
  Trophy,
} from 'lucide-react';
import { NewsArticle, NewsCategory, UserProfile } from '../types';
import { fetchNewsByCategory } from '../services/newsService';

interface NewsViewProps {
  profile: UserProfile;
}

export const NewsView: React.FC<NewsViewProps> = ({ profile }) => {
  const [activeCategory, setActiveCategory] = useState<NewsCategory>('Pakistan');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [articlesByCategory, setArticlesByCategory] = useState<Partial<Record<NewsCategory, NewsArticle[]>>>({});
  const [sourcesByCategory, setSourcesByCategory] = useState<
    Partial<Record<NewsCategory, Array<{ title: string; uri: string }>>>
  >({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isUrdu = profile.language === 'ur';
  const isRoman = profile.language === 'roman-ur';

  const categories: { id: NewsCategory; labelUrdu: string; labelRoman: string; labelEn: string; icon: any }[] = [
    { id: 'Pakistan', labelUrdu: 'پاکستان', labelRoman: 'Pakistan', labelEn: 'Pakistan', icon: Flag },
    { id: 'Technology', labelUrdu: 'ٹیکنالوجی', labelRoman: 'Technology', labelEn: 'Technology', icon: Cpu },
    { id: 'World', labelUrdu: 'عالمی خبریں', labelRoman: 'World', labelEn: 'World', icon: Globe },
    { id: 'Sports', labelUrdu: 'کھیل', labelRoman: 'Sports', labelEn: 'Sports', icon: Trophy },
  ];

  const loadCategory = useCallback(
    async (category: NewsCategory, force = false) => {
      if (!force && articlesByCategory[category] && articlesByCategory[category]!.length > 0) {
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetchNewsByCategory(category, profile.language);
        setArticlesByCategory((prev) => ({ ...prev, [category]: res.articles }));
        setSourcesByCategory((prev) => ({ ...prev, [category]: res.groundingSources }));
      } catch (e: any) {
        setError(e?.message || 'Live news load karne mein masla aya.');
      } finally {
        setLoading(false);
      }
    },
    [articlesByCategory, profile.language]
  );

  useEffect(() => {
    void loadCategory(activeCategory);
  }, [activeCategory, loadCategory]);

  const currentList = articlesByCategory[activeCategory] || [];
  const currentSources = sourcesByCategory[activeCategory] || [];

  const filteredNews = currentList.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q) ||
      item.source.toLowerCase().includes(q)
    );
  });

  const handleCopy = (item: NewsArticle) => {
    navigator.clipboard.writeText(`${item.title}\n\n${item.summary}`).catch(() => {});
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-4 space-y-5">
      {/* Category Tabs, Search Bar & Refresh */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 no-scrollbar">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-[36px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[var(--urfi-accent)] text-[var(--urfi-accent-contrast)] font-semibold shadow-md'
                    : 'urfi-glass-card text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isUrdu ? cat.labelUrdu : isRoman ? cat.labelRoman : cat.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isUrdu ? 'خبریں تلاش کریں...' : 'Search headlines...'}
              className="w-full min-h-[38px] bg-[var(--urfi-input)] px-3 py-1.5 pl-8 text-xs rounded-full border border-[var(--urfi-border)] text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-accent)]"
            />
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--urfi-text-muted)]" />
          </div>
          <button
            type="button"
            onClick={() => void loadCategory(activeCategory, true)}
            disabled={loading}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full urfi-glass-card text-[var(--urfi-text)] hover:border-[var(--urfi-accent)] cursor-pointer disabled:opacity-50"
            title="Refresh live news"
            aria-label="Refresh live news"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/35 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-300">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadCategory(activeCategory, true)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-white cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && currentList.length === 0 ? (
        <div className="p-10 text-center urfi-glass-card rounded-3xl space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[var(--urfi-accent)] mx-auto" />
          <p className="text-xs text-[var(--urfi-text-muted)]">
            {activeCategory} ki live khabrein web search se hasil ho rahi hain...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNews.map((article) => (
            <div
              key={article.id}
              className="relative p-5 rounded-3xl urfi-glass-card hover:border-[var(--urfi-accent)]/50 transition-all flex flex-col justify-between space-y-3 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[var(--urfi-text-muted)] font-mono">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[var(--urfi-accent)]" />
                    <span>{article.time}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--urfi-surface)] border border-[var(--urfi-border)] font-semibold text-[var(--urfi-text-muted)]">
                    {article.source}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--urfi-text)] group-hover:text-[var(--urfi-accent)] transition-colors leading-snug">
                  {article.title}
                </h3>

                <p className="text-xs text-[var(--urfi-text-muted)] leading-relaxed font-sans">
                  {article.summary}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--urfi-border-subtle)] text-xs text-[var(--urfi-text-muted)]">
                <span className="text-[10px] uppercase font-mono tracking-wider">
                  {article.category}
                </span>

                <div className="flex items-center gap-3">
                  {article.badge && article.badge.startsWith('http') && (
                    <a
                      href={article.badge}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[11px] text-[var(--urfi-accent)] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Source</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCopy(article)}
                    className="flex items-center gap-1 text-[11px] hover:text-[var(--urfi-accent)] transition-colors cursor-pointer"
                    title="Copy News"
                  >
                    {copiedId === article.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">{isUrdu ? 'کاپی ہو گئی' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{isUrdu ? 'شیئر' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {currentSources.length > 0 && (
        <div className="pt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[var(--urfi-text-muted)] mr-1">Verified sources:</span>
          {currentSources.slice(0, 5).map((src, idx) => (
            <a
              key={idx}
              href={src.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg urfi-glass-card text-[11px] text-[var(--urfi-accent)] hover:underline"
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[160px]">{src.title}</span>
            </a>
          ))}
        </div>
      )}

      {!loading && !error && filteredNews.length === 0 && (
        <div className="p-12 text-center text-[var(--urfi-text-muted)] urfi-glass-card rounded-3xl">
          <p>{isUrdu ? 'اس زمرے میں کوئی خبر نہیں ملی۔' : 'No news found matching your query.'}</p>
        </div>
      )}
    </div>
  );
};

export default NewsView;
