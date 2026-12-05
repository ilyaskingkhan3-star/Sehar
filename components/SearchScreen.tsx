import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Globe, 
  ExternalLink, 
  Sparkles, 
  CloudSun, 
  MapPin, 
  Wind, 
  Droplets, 
  Compass,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { UserProfile, GroundingSource, WeatherData } from '../types';
import { askGemini } from '../services/geminiService';
import { fetchCityWeather, POPULAR_CITIES } from '../services/weatherService';
import { speakText, stopSpeaking, isSpeaking, subscribeToSpeakingStatus } from '../services/speechService';

interface SearchScreenProps {
  profile: UserProfile;
  onNavigateToChatWithQuery: (query: string) => void;
}

export const SearchScreen: React.FC<SearchScreenProps> = ({
  profile,
  onNavigateToChatWithQuery,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<{ text: string; sources?: GroundingSource[] } | null>(null);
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

  const toggleSpeakResult = () => {
    if (isSpeakingResult) {
      stopSpeaking();
      setIsSpeakingResult(false);
    } else if (searchResult?.text) {
      stopSpeaking();
      setIsSpeakingResult(true);
      speakText(searchResult.text, profile.language, profile.voice, profile.speechRate || 1.0, () => {
        setIsSpeakingResult(false);
      });
    }
  };
  
  // Weather state
  const [selectedCity, setSelectedCity] = useState('Islamabad');
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);

  // Suggested trending searches
  const suggestedQueries = [
    { title: 'AI Advancements 2026', query: 'Latest AI breakthroughs and future technology in 2026' },
    { title: 'Pakistan Tech Ecosystem', query: 'Latest tech startups, IT export news in Pakistan' },
    { title: 'Gold & Currency Rates', query: 'Current gold price per tola and USD to PKR rate in Pakistan today' },
    { title: 'PSL Cricket Updates', query: 'Latest Pakistan Super League cricket match schedule and highlights' },
    { title: 'Renewable Energy', query: 'Solar panel prices and green energy projects in Pakistan' },
  ];

  // Load weather on mount
  useEffect(() => {
    loadWeather('Islamabad');
  }, []);

  const loadWeather = async (city: string) => {
    setIsWeatherLoading(true);
    try {
      const data = await fetchCityWeather(city);
      setWeatherData(data);
      setSelectedCity(city);
    } catch (e) {
      console.warn('Weather error:', e);
    } finally {
      setIsWeatherLoading(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim() || isSearching) return;

    setIsSearching(true);
    setSearchResult(null);

    try {
      const res = await askGemini({
        prompt: `Conduct a real-time web search and provide a thorough, structured, grounded summary for: "${searchQuery}". Cite verified facts, dates, and insights in clean language suitable for ${profile.name}.`,
        profile,
        useSearch: true,
      });
      setSearchResult(res);
    } catch (err: any) {
      setSearchResult({
        text: 'Search query encountered a connection issue. Please check your query or internet connection.',
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-4xl mx-auto w-full pb-24 pt-4 px-4 sm:px-6 relative">
      {/* Top Search Bar */}
      <div className="space-y-3 mb-6">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-[#00BFFF]/10 border border-[#00BFFF]/30 text-[#00E5FF]">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white tracking-wider font-sans">
              NEURAL <span className="text-[#00E5FF]">SEARCH</span>
            </h1>
            <p className="text-xs text-[#9AA4B2] font-mono">
              Live Web Grounding & Real-time Intelligence
            </p>
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSearch} className="relative flex items-center">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search the web with Google Grounding..."
            className="w-full pl-11 pr-24 py-3.5 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/30 focus:border-[#00E5FF] text-sm text-white placeholder:text-[#9AA4B2]/70 outline-none shadow-[0_8px_30px_rgba(5,8,22,0.6)] transition-all"
          />
          <Search className="w-5 h-5 text-[#9AA4B2] absolute left-3.5 pointer-events-none" />
          
          <button
            type="submit"
            disabled={!searchQuery.trim() || isSearching}
            className="absolute right-2 px-4 py-2 rounded-xl bg-gradient-to-tr from-[#00BFFF] to-[#00E5FF] text-slate-950 font-bold text-xs shadow-[0_0_15px_rgba(0,191,255,0.4)] disabled:opacity-40 hover:scale-105 active:scale-95 transition-all"
          >
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {/* Suggested Queries Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <span className="text-[10px] font-mono text-[#9AA4B2] uppercase shrink-0 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#00E5FF]" /> Trending:
          </span>
          {suggestedQueries.map((item, idx) => (
            <button
              key={idx}
              onClick={() => {
                setSearchQuery(item.query);
                setIsSearching(true);
                askGemini({
                  prompt: `Conduct a real-time web search for: "${item.query}". Summarize key information.`,
                  profile,
                  useSearch: true,
                })
                  .then(setSearchResult)
                  .catch((err: any) => {
                    setSearchResult({
                      text: err?.message || 'Search query encountered a connection issue. Please try again.',
                    });
                  })
                  .finally(() => setIsSearching(false));
              }}
              className="shrink-0 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-[#00BFFF]/15 border border-white/10 hover:border-[#00BFFF]/40 text-xs font-mono text-[#9AA4B2] hover:text-white transition-all active:scale-95"
            >
              {item.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="space-y-6">
        {/* Search Results Display */}
        {searchResult && (
          <div className="p-4 sm:p-6 rounded-2xl bg-[#0B1020]/80 backdrop-blur-xl border border-[#00BFFF]/30 shadow-[0_4px_25px_rgba(5,8,22,0.8)] space-y-4 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00E5FF]" />
                <span className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                  Grounding Synthesis
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSpeakResult}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-mono transition-all active:scale-95 border cursor-pointer ${
                    isSpeakingResult
                      ? 'bg-[#00BFFF]/20 text-[#00E5FF] border-[#00BFFF]/40 shadow-[0_0_10px_rgba(0,191,255,0.3)] animate-pulse'
                      : 'bg-white/[0.04] text-[#9AA4B2] border-white/10 hover:text-white hover:border-[#00BFFF]/30'
                  }`}
                  title={isSpeakingResult ? 'Stop reading summary' : 'Read aloud with Web Speech API'}
                >
                  {isSpeakingResult ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isSpeakingResult ? 'Stop Speech' : 'Listen Aloud'}</span>
                </button>
                <button
                  onClick={() => onNavigateToChatWithQuery(searchQuery)}
                  className="text-[11px] font-mono text-[#00E5FF] hover:underline flex items-center gap-1"
                >
                  Continue in Chat →
                </button>
              </div>
            </div>

            {/* Content text */}
            <div className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap font-sans">
              {searchResult.text}
            </div>

            {/* Sources List */}
            {searchResult.sources && searchResult.sources.length > 0 && (
              <div className="mt-4 pt-3 border-t border-white/10 space-y-2">
                <span className="text-[10px] font-mono text-[#00E5FF] uppercase font-bold tracking-wider block">
                  Grounding Sources ({searchResult.sources.length})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {searchResult.sources.map((s, i) => (
                    <a
                      key={i}
                      href={s.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between group transition-all"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <p className="text-xs font-medium text-white truncate group-hover:text-[#00E5FF]">
                          {s.title || 'Web Resource'}
                        </p>
                        <p className="text-[10px] text-[#9AA4B2] truncate font-mono">
                          {s.uri}
                        </p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#9AA4B2] group-hover:text-white shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live Weather & Location Intelligence Widget */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#0B1020]/70 backdrop-blur-xl border border-[#00BFFF]/20 shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudSun className="w-4 h-4 text-[#00E5FF]" />
              <h2 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider font-mono">
                LIVE WEATHER INTELLIGENCE
              </h2>
            </div>
            <button
              onClick={() => loadWeather(selectedCity)}
              className="p-1 text-[#9AA4B2] hover:text-[#00E5FF] transition-colors"
              title="Refresh Weather"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isWeatherLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* City Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            {POPULAR_CITIES.map((city) => (
              <button
                key={city.name}
                onClick={() => loadWeather(city.name)}
                className={`px-3 py-1 rounded-full text-xs font-mono transition-all active:scale-95 shrink-0 ${
                  selectedCity === city.name
                    ? 'bg-[#00BFFF]/20 text-[#00E5FF] border border-[#00BFFF]/50 font-bold shadow-[0_0_8px_rgba(0,191,255,0.3)]'
                    : 'bg-white/[0.04] text-[#9AA4B2] hover:text-white border border-white/10'
                }`}
              >
                {city.name} <span className="opacity-60 text-[10px] font-nastaliq">{city.urdu}</span>
              </button>
            ))}
          </div>

          {/* Weather Card Content */}
          {weatherData && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-center">
                <span className="text-[10px] text-[#9AA4B2] uppercase font-mono block">Temperature</span>
                <span className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-0.5 block">
                  {weatherData.temp}°C
                </span>
                <span className="text-[11px] text-[#00E5FF] font-medium">{weatherData.condition}</span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-center">
                <span className="text-[10px] text-[#9AA4B2] uppercase font-mono block">Feels Like</span>
                <span className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-0.5 block">
                  {weatherData.feelsLike}°C
                </span>
                <span className="text-[11px] text-[#9AA4B2]">Thermal Comfort</span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-center">
                <span className="text-[10px] text-[#9AA4B2] uppercase font-mono block flex items-center justify-center gap-1">
                  <Droplets className="w-3 h-3 text-cyan-400" /> Humidity
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-0.5 block">
                  {weatherData.humidity}%
                </span>
                <span className="text-[11px] text-[#9AA4B2]">Relative</span>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-center">
                <span className="text-[10px] text-[#9AA4B2] uppercase font-mono block flex items-center justify-center gap-1">
                  <Wind className="w-3 h-3 text-cyan-400" /> Wind Speed
                </span>
                <span className="text-xl sm:text-2xl font-extrabold text-white font-mono mt-0.5 block">
                  {weatherData.windSpeed} km/h
                </span>
                <span className="text-[11px] text-[#9AA4B2]">Breeze</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
