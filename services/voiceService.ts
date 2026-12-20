import { GeminiVoice } from '../types';
import { speakText, stopSpeaking } from './speechService';
import { normalizeFemaleVoiceName } from './femalePersona';

/**
 * Official Female Prebuilt Voices for the Gemini Live & TTS APIs
 * (Strictly female-only catalog with Urdu & Pakistani English phonetics metadata).
 */
export const FEMALE_VOICES_CATALOG: GeminiVoice[] = [
  {
    name: 'Sulafat',
    gender: 'female',
    tone: 'Warm, Soft & Sweet (Default Pakistani Urdu Female)',
    toneRomanUrdu: 'Narm, meethi aur qudrati Pakistani Urdu (Default)',
    description: 'Rich, soft, sweet, and confident Pakistani female timbre with natural breathing rhythm. Ideal for calm, caring Roman Urdu, Urdu, and English conversations.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Assalamualaikum Ilyas! Main URFI hoon. Aapki personal AI assistant. Batayein, aaj main aapki kya madad kar sakti hoon?',
    samplePhraseUrdu: 'السلام علیکم الیاس! میں عُرفی ہوں۔ آپ کی پرسنل اے آئی اسسٹنٹ۔ بتائیں، آج میں آپ کی کیا مدد کر سکتی ہوں؟',
    source: 'live-catalog'
  },
  {
    name: 'Kore',
    gender: 'female',
    tone: 'Firm & Articulate',
    toneRomanUrdu: 'Pukhta aur saaf talaffuz',
    description: 'Crisp, confident, and crystal-clear enunciation. Great clarity for Pakistani Urdu, Roman Urdu, and Pakistani English with balanced feminine warmth.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Ji Ilyas, main sun rahi hoon. Aap apna hukam dein.',
    samplePhraseUrdu: 'جی الیاس، میں سن رہی ہوں۔ آپ اپنا حکم دیں۔',
    source: 'live-catalog'
  },
  {
    name: 'Aoede',
    gender: 'female',
    tone: 'Breezy & Natural',
    toneRomanUrdu: 'Halki-phulki aur qudrati',
    description: 'Light, friendly, and highly expressive. Excellent for everyday conversation, Pakistani English flow, and natural Urdu storytelling.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Yeh meri halki-phulki, dostana aur qudrati female awaaz hai.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ یہ میری قدرتی اور نرم آواز ہے۔',
    source: 'live-catalog'
  },
  {
    name: 'Zephyr',
    gender: 'female',
    tone: 'Bright & Energetic',
    toneRomanUrdu: 'Roshan aur purjosh',
    description: 'Vibrant, cheerful, and quick-witted. Delivers information with enthusiasm and warmth.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Main aap ki madad ke liye har waqt tayyar hoon!',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ میں آپ کی مدد کے لیے تیار ہوں!',
    source: 'live-catalog'
  },
  {
    name: 'Leda',
    gender: 'female',
    tone: 'Youthful & Kind',
    toneRomanUrdu: 'Narm-kho aur meherban',
    description: 'Soft-spoken, gentle, and polite. Ideal for reminders, mindfulness, and calm companionship.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Narm aur shafqat bhara andaaz-e-guftagu.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ نرم اور محبت بھرا انداز۔',
    source: 'live-catalog'
  },
  {
    name: 'Autonoe',
    gender: 'female',
    tone: 'Bright & Professional',
    toneRomanUrdu: 'Roshan aur professional',
    description: 'Polished articulation, crisp consonants and neutral warmth for work and planning.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Professional aur qaabil-e-aitimad mashwara.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ قابلِ اعتماد اور پروفیشنل مشورہ۔',
    source: 'live-catalog'
  },
  {
    name: 'Erinome',
    gender: 'female',
    tone: 'Clear & Elegant',
    toneRomanUrdu: 'Saaf aur shaista',
    description: 'Sophisticated pronunciation with balanced acoustic clarity.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Shaista aur khubsurat guftagu.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ شائستہ اور خوبصورت گفتگو۔',
    source: 'live-catalog'
  },
  {
    name: 'Laomedeia',
    gender: 'female',
    tone: 'Upbeat & Animated',
    toneRomanUrdu: 'Pur-josh aur muskurati',
    description: 'Expressive intonation curves with smiling audio resonance.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Muskurahat ke sath har sawal ka jawab!',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ مسکراہٹ کے ساتھ ہر سوال کا جواب!',
    source: 'live-catalog'
  },
  {
    name: 'Sadachbia',
    gender: 'female',
    tone: 'Lively & Quick',
    toneRomanUrdu: 'Chust aur taaza-dam',
    description: 'Agile voice dynamics, optimal for quick daily updates.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Taaza tareen khabrein aur fori jowabat.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ تازہ ترین خبریں اور فوری جوابات۔',
    source: 'live-catalog'
  },
  {
    name: 'Achernar',
    gender: 'female',
    tone: 'Soft & Empathetic',
    toneRomanUrdu: 'Narm aur hamdardana',
    description: 'Gentle pitch with high emotional range and attentive pacing.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Aap ki baat poore dhiyan se sun rahi hoon.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ آپ کی بات پورے دھیان سے سن رہی ہوں۔',
    source: 'live-catalog'
  },
  {
    name: 'Sadaltager',
    gender: 'female',
    tone: 'Knowledgeable & Articulate',
    toneRomanUrdu: 'Ilmi aur danishwarana',
    description: 'Scholarly articulation with exact syllable emphasis.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Ilm aur tehqeeq par mabni jowabat.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ علم اور تحقیق پر مبنی جوابات۔',
    source: 'live-catalog'
  },
  {
    name: 'Callirrhoe',
    gender: 'female',
    tone: 'Easy-going & Soothing',
    toneRomanUrdu: 'Sukoon-bakhsh aur aasan',
    description: 'Soothing rhythm without tension, great for evening interactions.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Shaam ki pursukoon guftagu ke liye.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ شام کی پرسکون گفتگو کے لیے۔',
    source: 'live-catalog'
  },
  {
    name: 'Despina',
    gender: 'female',
    tone: 'Smooth & Velvet',
    toneRomanUrdu: 'Resham jaisi rawani',
    description: 'Polished female timbre with silky micro-inflections.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Bohat hi mithi aur purkashish aawaz.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ بہت ہی میٹھی اور پُرکشش آواز۔',
    source: 'live-catalog'
  },
  {
    name: 'Pulcherrima',
    gender: 'female',
    tone: 'Forward & Direct',
    toneRomanUrdu: 'Wazeh aur fori',
    description: 'High vocal projection, directly engages the listener.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Seedha mudda aur wazeh baat.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ سیدھا مدعا اور واضح بات۔',
    source: 'live-catalog'
  },
  {
    name: 'Vindemiatrix',
    gender: 'female',
    tone: 'Gentle & Delicate',
    toneRomanUrdu: 'Nazaakat aur narmi',
    description: 'Delicate, whisper-soft tone with serene frequency balance.',
    isUrduOptimized: true,
    samplePhraseRoman: 'Main URFI hoon, Ilyas. Nihayat narm aur khamosh sakoon.',
    samplePhraseUrdu: 'میں عُرفی ہوں، الیاس۔ نہایت نرم اور پُرسکون آواز۔',
    source: 'live-catalog'
  }
];

export const GEMINI_LIVE_VOICES_CATALOG: GeminiVoice[] = FEMALE_VOICES_CATALOG;

const FEMALE_NAME_SET = new Set(FEMALE_VOICES_CATALOG.map((v) => v.name.toLowerCase()));
const LOCAL_STORAGE_KEY = 'urfi_fetched_gemini_voices_female_v2';
const LOCAL_STORAGE_TIMESTAMP_KEY = 'urfi_voices_last_fetched';

/**
 * Retrieves cached female voices from local storage, or defaults to the verified female catalog.
 */
export function getStoredVoices(): GeminiVoice[] {
  if (typeof window === 'undefined') return FEMALE_VOICES_CATALOG;
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const femaleOnly = parsed.filter(
          (v: GeminiVoice) => v?.gender === 'female' && FEMALE_NAME_SET.has(String(v?.name || '').toLowerCase())
        );
        if (femaleOnly.length > 0) return femaleOnly;
      }
    }
  } catch (e) {
    console.warn('Could not read cached voices', e);
  }
  return FEMALE_VOICES_CATALOG;
}

/**
 * Fetches available voices from the Gemini Live / Google Voice API dynamically,
 * strictly filtered to female voices only.
 */
export async function fetchGeminiLiveVoices(_apiKey?: string): Promise<{
  voices: GeminiVoice[];
  source: 'api' | 'live-catalog';
  timestamp: number;
}> {
  const timestamp = Date.now();
  let discoveredVoices: GeminiVoice[] = [];
  let source: 'api' | 'live-catalog' = 'live-catalog';

  try {
    const response = await fetch('/api/voices', {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.voiceNames) && data.voiceNames.length > 0) {
        source = 'api';
        const apiVoiceNames = new Set<string>(data.voiceNames);

        discoveredVoices = FEMALE_VOICES_CATALOG.map(catalogVoice => {
          const hasMatch = Array.from(apiVoiceNames).some(name =>
            name.toLowerCase().includes(catalogVoice.name.toLowerCase())
          );
          return {
            ...catalogVoice,
            source: hasMatch ? 'api' : 'live-catalog'
          };
        });
      }
    }
  } catch (e) {
    console.info('Live API voices discovery query returned, using female Live catalog:', e);
  }

  if (discoveredVoices.length === 0) {
    discoveredVoices = [...FEMALE_VOICES_CATALOG];
  }

  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(discoveredVoices));
    localStorage.setItem(LOCAL_STORAGE_TIMESTAMP_KEY, String(timestamp));
  } catch (e) {
    console.warn('Could not cache voices to localStorage', e);
  }

  return {
    voices: discoveredVoices,
    source,
    timestamp
  };
}

/**
 * Speaks an audition preview sample for a chosen female voice.
 */
export function playVoiceAudition(
  voice: GeminiVoice,
  language: 'ur' | 'roman-ur' | 'en' = 'roman-ur',
  pitch?: number
): void {
  stopSpeaking();
  const safeVoice = normalizeFemaleVoiceName(voice.name);
  const sample = language === 'ur'
    ? (voice.samplePhraseUrdu || `${safeVoice}: میں عُرفی ہوں، الیاس۔`)
    : (voice.samplePhraseRoman || `Main URFI hoon, Ilyas. Yeh ${safeVoice} ki awaaz ka namoona hai.`);

  speakText(sample, language, safeVoice, 1.0, pitch);
}
