import { NewsArticle, NewsCategory, UserLanguage } from '../types';
import { generateGeminiContent } from './geminiService';

const CATEGORY_TOPICS: Record<NewsCategory, string> = {
  Pakistan: 'latest major breaking news and top headlines in Pakistan today',
  Technology: 'latest major AI, smartphones, and technology news headlines today',
  World: 'latest major international world news headlines today',
  Sports: 'latest major cricket and international sports news headlines today',
};

export interface LiveNewsResult {
  articles: NewsArticle[];
  groundingSources: Array<{ title: string; uri: string }>;
  fetchedAt: number;
}

function stripJsonFences(raw: string): string {
  return raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

export async function fetchNewsByCategory(
  category: NewsCategory,
  language: UserLanguage = 'roman-ur'
): Promise<LiveNewsResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Internet connection nahi hai (Offline). Taza khabrein load karne ke liye network check karein.');
  }

  const langLabel =
    language === 'ur'
      ? 'Pakistani Urdu (اردو script)'
      : language === 'en'
      ? 'clear English'
      : 'natural Roman Urdu';

  const prompt = `Search the web for the ${CATEGORY_TOPICS[category]}.
Return ONLY a valid JSON array (no extra prose) of 4 to 6 real, current news items found in search results.
Each object in the JSON array MUST have exact keys:
- "title": headline written in ${langLabel}
- "summary": concise 1-2 sentence summary in ${langLabel}
- "source": publisher or outlet name
- "time": relative recency string (e.g. "Today", "Aaj")
- "url": source URL if available, or ""

Never invent fake stories. Only summarize actual search results.`;

  const response = await generateGeminiContent({
    contents: prompt,
    useSearch: true,
    isThinkingMode: false,
  });

  const cleaned = stripJsonFences(response.text || '');
  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (!arrayMatch) {
    throw new Error('Live news feed parse nahi ho saki. Dobara refresh karein.');
  }

  let parsed: any[];
  try {
    parsed = JSON.parse(arrayMatch[0]);
  } catch {
    throw new Error('Live news format durust nahi mila. Dobara refresh karein.');
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Is category mein koi taza khabar nahi mili.');
  }

  const articles: NewsArticle[] = parsed
    .filter((item) => item && typeof item.title === 'string' && item.title.trim())
    .slice(0, 6)
    .map((item, index) => ({
      id: `live-${category.toLowerCase()}-${Date.now()}-${index}`,
      title: String(item.title).trim(),
      summary: String(item.summary || '').trim(),
      category,
      source: String(item.source || 'Web News').trim(),
      time: String(item.time || 'Live').trim(),
      badge: typeof item.url === 'string' && item.url.startsWith('http') ? item.url : undefined,
    }));

  return {
    articles,
    groundingSources: response.sources || [],
    fetchedAt: Date.now(),
  };
}
