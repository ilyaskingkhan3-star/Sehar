import { UrfiMoodType } from '../types';

export interface SentimentAnalysisResult {
  mood: UrfiMoodType;
  sentiment: 'happy' | 'neutral' | 'concerned';
  score: number; // -1.0 (concerned/negative) to +1.0 (happy/positive), 0 is neutral
  confidence: number;
  label: string;
  romanUrduLabel: string;
  urduScript: string;
  detectedKeywords: string[];
}

export interface SentimentMessageTurn {
  role: string;
  text: string;
}

export interface SentimentContextOptions {
  userInput?: string;
  assistantOutput?: string;
  recentMessages?: SentimentMessageTurn[];
  currentMood?: UrfiMoodType;
  isStreaming?: boolean;
}

// Urdu, Roman Urdu, and English trigger dictionaries per mood
const HAPPY_PATTERNS = [
  'khush', 'khushi', 'khushgawaar', 'khushgawar', 'khushhaal', 'muskurahat', 'khushboo',
  'shukriya', 'jazakallah', 'alhamdulillah', 'subhanallah', 'mashaallah', 'mashallah',
  'bohot shukriya', 'mubarak', 'mubarakbaad', 'congrats', 'congratulations',
  'pyara', 'haseen', 'acha laga', 'bohot acha', 'accha laga', 'khoobsurat', 'sundar',
  'thank you', 'thanks', 'glad', 'happy', 'wonderful', 'blessed', 'love it', 'delighted',
  'خوش', 'خوشی', 'خوشگوار', 'مسرت', 'مسکراہٹ', 'خوشحال',
  'مبارک', 'مبارکباد', 'شکریہ', 'جزاک اللہ', 'الحمدللہ', 'ماشاءاللہ', 'سبحان اللہ',
  'پیارا', 'حسین', 'خوبصورت', 'بہت اچھا'
];

const CHEERFUL_PATTERNS = [
  'haha', 'hehe', 'lol', 'zabardast', 'shandar', 'shandaar', 'kamaal', 'kamal',
  'behtareen', 'bohot khoob', 'lajawab', 'aala', 'maza agaya', 'maza aya', 'bohot maza',
  'enjoy', 'mast', 'chha gaye', 'fit hai', 'awesome', 'great', 'amazing', 'excited',
  'woohoo', 'hurray', 'party', 'celebrate', 'wah',
  'زبردست', 'شاندار', 'کمال', 'بہترین', 'بہت خوب', 'لاجواب', 'اعلی', 'اعلیٰ',
  'مزہ آگیا', 'مزہ آیا', 'لطف', 'واہ'
];

const CONCERNED_PATTERNS = [
  'pareshan', 'pareshani', 'fikr', 'fikar', 'fiker', 'fikarmand', 'tension', 'stress', 'depression',
  'udaas', 'udas', 'udasi', 'gham', 'ghamgeen', 'dukh', 'dard', 'takleef', 'taklif', 'chot',
  'bemaar', 'bimar', 'bimari', 'beemari', 'tabiyat kharab', 'tabiyat theek nahi', 'sardard', 'bukhar', 'mariz',
  'rona', 'ro raha', 'ro rahi', 'aansoo', 'mayoos', 'mayoosi', 'na-umeed', 'dil dukha', 'dil toot',
  'dar lag raha', 'khauf', 'khofzada', 'ghabrahat', 'bechain', 'bechaini', 'khatra',
  'masla hai', 'masla', 'maslay', 'mushkil', 'mushkilaat', 'tang agaya', 'tang aagaya', 'phansa hua',
  'nuqsan', 'nuqsaan', 'afsos', 'tabahi', 'kharab', 'bura hua', 'buri khabar', 'barbaad',
  'gussa', 'naraz', 'narazgi', 'naraaz', 'nafrat', 'chidh',
  'sad', 'unhappy', 'depressed', 'anxious', 'anxiety', 'worried', 'concerned', 'troubled',
  'problem', 'issue', 'sick', 'hurting', 'pain', 'crying', 'tears', 'fear', 'afraid',
  'urgent', 'emergency', 'help me', 'madad', 'broken', 'failed', 'crash', 'bug', 'stuck', 'error',
  'پریشان', 'پریشانی', 'فکر', 'فکرمند', 'غم', 'اداس', 'اداسی', 'دکھ', 'درد', 'تکلیف',
  'بیمار', 'بیماری', 'طبیعت خراب', 'طبیعت ناساز', 'بخار', 'سردرد',
  'رو رہا', 'رو رہی', 'رونا', 'آنسو', 'مایوس', 'مایوسی', 'ناامید', 'دل ٹوٹ',
  'ڈر', 'خوف', 'گھبراہٹ', 'بے چینی', 'خطرہ', 'مسئلہ', 'مسائل', 'مشکل', 'مشکلات',
  'نقصان', 'افسوس', 'تباہی', 'خراب', 'برا', 'غصہ', 'ناراض', 'ناراضگی', 'مدد'
];

const EMPATHETIC_PATTERNS = [
  'akela', 'akeli', 'tanha', 'tanhai', 'thak gaya', 'thak gayi', 'thakan', 'dil bhari',
  'samajh sakti', 'samajh sakta', 'hamdardi', 'dil se', 'sath hoon', 'fikar mat', 'maaf',
  'lonely', 'alone', 'exhausted', 'tired', 'overwhelmed', 'burnout', 'heartbroken', 'hurt',
  'here for you', 'understand', 'i feel you', 'sorry', 'comfort', 'support me',
  'اکیلا', 'تنہا', 'تنہائی', 'تھک', 'ہمدردی', 'معاف', 'ساتھ ہوں'
];

const ANALYTICAL_PATTERNS = [
  'tajzia', 'calculate', 'hisab', 'formula', 'logic', 'data', 'science', 'math', 'reason',
  'wajah', 'dalil', 'analyze', 'analysis', 'algorithm', 'architecture', 'database', 'sql',
  'debug', 'compare', 'comparison', 'benchmark', 'explain why', 'how does', 'step by step',
  'code', 'function', 'query', 'strategy', 'breakdown',
  'تجزیہ', 'حساب', 'منطق', 'دلیل', 'سائنس'
];

const CREATIVE_PATTERNS = [
  'shair', 'shayari', 'poetry', 'ghazal', 'nazm', 'kahani', 'story', 'poem', 'art',
  'takhleeq', 'tasweer', 'imagine', 'design', 'brainstorm', 'creative', 'draw', 'paint',
  'lyrics', 'song', 'novel', 'theme idea', 'aesthetic',
  'شعر', 'شاعری', 'غزل', 'نظم', 'کہانی', 'تصویر', 'تخلیق'
];

const SERENE_PATTERNS = [
  'sukoon', 'pursukoon', 'shanti', 'aaram', 'neend', 'dua', 'relax', 'calm', 'peace',
  'peaceful', 'breathe', 'meditate', 'meditation', 'quiet', 'tranquil', 'soothing', 'rest',
  'سکون', 'پُرسکون', 'آرام', 'دعا', 'نیند', 'خاموشی'
];

const FOCUSED_PATTERNS = [
  'alarm', 'reminder', 'schedule', 'plan', 'task', 'todo', 'focus', 'meeting', 'deadline',
  'yaad dilana', 'yaad dila', 'timer', 'kaam', 'checklist', 'priority', 'roadmap',
  'یاد دلانا', 'کام', 'الارم'
];

const NEGATION_LATIN_REGEX = /\b(nahi|nahe|nahee|nhi|mat|bina|baghair|no|not|never|dont|don't|cant|can't|won't|didn't)\b/i;
const NEGATION_URDU_REGEX = /(نہیں|نہ|مت|بغیر)/;
const CONTRAST_SPLIT_REGEX = /[.!?،۔;\n]+|\b(?:lekin|magar|par|but|however|though)\b/i;

const MOOD_META: Record<UrfiMoodType, { label: string; romanUrduLabel: string; urduScript: string; sentiment: 'happy' | 'neutral' | 'concerned' }> = {
  happy: { label: 'Happy', romanUrduLabel: 'Khush-Gawaar', urduScript: 'خوش گوار', sentiment: 'happy' },
  cheerful: { label: 'Cheerful', romanUrduLabel: 'Khush-Gawaar', urduScript: 'خوش گوار', sentiment: 'happy' },
  concerned: { label: 'Concerned', romanUrduLabel: 'Fikarmand', urduScript: 'فکرمند', sentiment: 'concerned' },
  empathetic: { label: 'Empathetic', romanUrduLabel: 'Hamdardana', urduScript: 'ہمدردانہ', sentiment: 'concerned' },
  analytical: { label: 'Analytical', romanUrduLabel: 'Tajziyati', urduScript: 'تجزیاتی', sentiment: 'neutral' },
  creative: { label: 'Creative', romanUrduLabel: 'Takhleeqi', urduScript: 'تخلیقی', sentiment: 'happy' },
  serene: { label: 'Serene', romanUrduLabel: 'Pursukoon', urduScript: 'پُرسکون', sentiment: 'neutral' },
  focused: { label: 'Focused', romanUrduLabel: 'Pur-Azm', urduScript: 'پُرعزم', sentiment: 'neutral' },
  neutral: { label: 'Neutral', romanUrduLabel: 'Mutawazan', urduScript: 'متوازن', sentiment: 'neutral' },
};

const patternRegexCache = new Map<string, RegExp>();

function matchesPattern(text: string, pattern: string): boolean {
  // Check Urdu/Unicode directly; use word boundaries for ASCII/Roman Urdu terms
  if (/[^\x00-\x7F]/.test(pattern)) {
    return text.includes(pattern);
  }
  let regex = patternRegexCache.get(pattern);
  if (!regex) {
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    regex = new RegExp(`\\b${escaped}\\b`, 'i');
    patternRegexCache.set(pattern, regex);
  }
  return regex.test(text);
}

interface ScoredMoodBuckets {
  buckets: Record<UrfiMoodType, number>;
  keywords: string[];
}

function scoreTextClauses(text: string, multiplier = 1.0): ScoredMoodBuckets {
  const buckets: Record<UrfiMoodType, number> = {
    happy: 0,
    cheerful: 0,
    concerned: 0,
    empathetic: 0,
    analytical: 0,
    creative: 0,
    serene: 0,
    focused: 0,
    neutral: 0,
  };
  const keywords: string[] = [];

  if (!text || !text.trim()) {
    return { buckets, keywords };
  }

  const clauses = text
    .split(CONTRAST_SPLIT_REGEX)
    .map((c) => c.trim())
    .filter(Boolean);

  clauses.forEach((clause, idx) => {
    const lowerClause = clause.toLowerCase();
    // Later clauses (e.g. after "but / lekin / magar") reflect immediate turn state stronger
    const recencyWeight = clauses.length > 1 && idx === clauses.length - 1 ? 1.25 : 1.0;
    const w = multiplier * recencyWeight;

    let clauseHappy = 0;
    let clauseCheerful = 0;
    let clauseConcerned = 0;
    let clauseEmpathetic = 0;

    HAPPY_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        clauseHappy += (p.length > 5 ? 1.35 : 1.0) * w;
      }
    });
    CHEERFUL_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        clauseCheerful += (p.length > 5 ? 1.35 : 1.0) * w;
      }
    });
    CONCERNED_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        clauseConcerned += (p.length > 5 ? 1.35 : 1.0) * w;
      }
    });
    EMPATHETIC_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        clauseEmpathetic += (p.length > 5 ? 1.35 : 1.0) * w;
      }
    });
    ANALYTICAL_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        buckets.analytical += (p.length > 5 ? 1.3 : 1.0) * w;
      }
    });
    CREATIVE_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        buckets.creative += (p.length > 5 ? 1.3 : 1.0) * w;
      }
    });
    SERENE_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        buckets.serene += (p.length > 5 ? 1.3 : 1.0) * w;
      }
    });
    FOCUSED_PATTERNS.forEach((p) => {
      if (matchesPattern(lowerClause, p)) {
        keywords.push(p);
        buckets.focused += (p.length > 5 ? 1.25 : 0.95) * w;
      }
    });

    const hasNegation = NEGATION_LATIN_REGEX.test(lowerClause) || NEGATION_URDU_REGEX.test(clause);
    if (hasNegation) {
      if ((clauseHappy > 0 || clauseCheerful > 0) && clauseConcerned === 0) {
        // e.g. "khush nahi hoon", "not happy"
        clauseConcerned += (clauseHappy + clauseCheerful) * 0.9;
        clauseHappy = 0;
        clauseCheerful = 0;
      } else if (clauseConcerned > 0 && clauseHappy === 0 && clauseCheerful === 0) {
        // e.g. "koi masla nahi", "no problem", "tension nahi"
        buckets.serene += clauseConcerned * 0.85;
        clauseConcerned = 0;
      }
    }

    buckets.happy += clauseHappy;
    buckets.cheerful += clauseCheerful;
    buckets.concerned += clauseConcerned;
    buckets.empathetic += clauseEmpathetic;
  });

  // Exclamation energy boosts cheerful / concerned slightly
  if (text.includes('!')) {
    if (buckets.happy > 0 || buckets.cheerful > 0) buckets.cheerful += 0.35 * multiplier;
    if (buckets.concerned > 0) buckets.concerned += 0.25 * multiplier;
  }

  return { buckets, keywords };
}

/**
 * Analyzes sentiment and emotional triggers across single text or conversational turns
 * (user input + assistant output + exponentially decayed recent context).
 */
export function analyzeUrduSentiment(
  text: string,
  options?: SentimentContextOptions
): SentimentAnalysisResult {
  const userInput = options?.userInput?.trim() || '';
  const assistantOutput = options?.assistantOutput?.trim() ?? text?.trim() ?? '';
  const recentMessages = options?.recentMessages || [];

  if (!userInput && !assistantOutput && recentMessages.length === 0) {
    return {
      mood: options?.currentMood || 'neutral',
      sentiment: 'neutral',
      score: 0,
      confidence: 0.5,
      ...MOOD_META[options?.currentMood || 'neutral'],
      detectedKeywords: [],
    };
  }

  // Score current turn with strong weight on user trigger keywords for immediate adaptation
  const userScored = scoreTextClauses(userInput, 1.45);
  const outputScored = scoreTextClauses(
    assistantOutput,
    options?.isStreaming && userInput ? 0.85 : 1.0
  );

  const combinedBuckets: Record<UrfiMoodType, number> = {
    happy: userScored.buckets.happy + outputScored.buckets.happy,
    cheerful: userScored.buckets.cheerful + outputScored.buckets.cheerful,
    concerned: userScored.buckets.concerned + outputScored.buckets.concerned,
    empathetic: userScored.buckets.empathetic + outputScored.buckets.empathetic,
    analytical: userScored.buckets.analytical + outputScored.buckets.analytical,
    creative: userScored.buckets.creative + outputScored.buckets.creative,
    serene: userScored.buckets.serene + outputScored.buckets.serene,
    focused: userScored.buckets.focused + outputScored.buckets.focused,
    neutral: 0,
  };

  const currentTurnPeak = Math.max(...Object.values(combinedBuckets));
  const collectedKeywords = [...userScored.keywords, ...outputScored.keywords];

  // Apply fast exponential recency decay over at most the last 3 messages,
  // and bypass historical inertia completely whenever the current turn carries strong triggers.
  if (currentTurnPeak < 1.35 && recentMessages.length > 0) {
    const tail = recentMessages.slice(-3).reverse(); // newest first
    const decayWeights = [0.32, 0.14, 0.06];
    tail.forEach((turn, i) => {
      if (!turn.text) return;
      const roleBoost = turn.role === 'user' ? 1.15 : 0.85;
      const histScored = scoreTextClauses(turn.text, (decayWeights[i] || 0.05) * roleBoost);
      (Object.keys(combinedBuckets) as UrfiMoodType[]).forEach((k) => {
        combinedBuckets[k] += histScored.buckets[k];
      });
    });
  }

  // If user is distressed/lonely/hurt & assistant is supportive, blend empathetic/concerned gracefully
  if (userScored.buckets.concerned > 0 && outputScored.buckets.empathetic > 0) {
    combinedBuckets.empathetic += userScored.buckets.concerned * 0.45;
  }

  // Determine winning mood
  let bestMood: UrfiMoodType = 'neutral';
  let bestScore = 0;

  const priorityOrder: UrfiMoodType[] = [
    'concerned',
    'empathetic',
    'cheerful',
    'happy',
    'creative',
    'analytical',
    'serene',
    'focused',
  ];

  for (const candidate of priorityOrder) {
    const val = combinedBuckets[candidate];
    if (val > bestScore) {
      bestScore = val;
      bestMood = candidate;
    }
  }

  // If no strong keyword triggers fired in a short message, hold currentMood softly unless neutral
  if (bestScore < 0.75) {
    bestMood = options?.currentMood && options.currentMood !== 'neutral' ? options.currentMood : 'neutral';
  }

  const posTotal = combinedBuckets.happy + combinedBuckets.cheerful + combinedBuckets.creative * 0.5 + combinedBuckets.serene * 0.4;
  const negTotal = combinedBuckets.concerned + combinedBuckets.empathetic * 0.45;
  const totalWeight = posTotal + negTotal;
  const normalizedScore =
    totalWeight > 0 ? Math.max(-1, Math.min(1, (posTotal - negTotal) / Math.max(1, totalWeight))) : 0;

  const meta = MOOD_META[bestMood];
  return {
    mood: bestMood,
    sentiment: meta.sentiment,
    score: Math.round(normalizedScore * 100) / 100,
    confidence: Math.min(0.96, bestScore > 0 ? 0.58 + bestScore * 0.12 : 0.65),
    label: meta.label,
    romanUrduLabel: meta.romanUrduLabel,
    urduScript: meta.urduScript,
    detectedKeywords: Array.from(new Set(collectedKeywords)).slice(0, 8),
  };
}
