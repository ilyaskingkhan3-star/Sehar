import { UserLanguage } from '../types';

export type DetectedSpeechScript = 'ur' | 'roman-ur' | 'en';

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF]/;

const ROMAN_URDU_MARKERS =
  /\b(assalam|walaikum|salam|shukriya|khuda|allah|inshaallah|mashallah|alhamdulillah|meherbani|hoon|hai|hain|nahi|nahin|kya|kyun|kyon|kyunki|kaise|kahan|kab|kaun|kitna|kitne|kitni|mein|aap|aapka|aapki|aapke|mera|meri|mere|hum|humara|hamara|tum|tera|mujhe|tujhe|theek|thik|acha|achha|bilkul|zaroor|bohot|bahut|zyada|ziyada|thoda|thora|abhi|phir|lekin|magar|agar|taake|yaani|matlab|karein|karo|karna|karne|karti|karungi|bataungi|raha|rahi|rahe|rahein|chahiye|sakta|sakti|sakte|batao|batayein|batain|samajh|samajhti|samjhi|masla|fikar|khush|udaas|pareshan|waqt|subah|shaam|raat|aaj|kal|pehle|saath|liye|waada|dost|zindagi|jawab|sawal|kholo|banao|sunao|lagao|urfi|ilyas|ji)\b/i;

const URDU_CONTEXT_FOR_MAIN_BEFORE =
  /\b(ji|aur|lekin|magar|agar|ab|abhi|phir|kyunki|kyonki|toh|haan|nahi|nahin|aap|khud|sab|kal|aaj|subah|shaam|raat|wahan|yahan)\s+main\b/gi;

const URDU_CONTEXT_FOR_MAIN_AFTER =
  /\bmain\s+(hoon|hun|ne|ko|se|ka|ki|ke|aap|aapko|aapse|tum|tumhe|abhi|phir|kal|aaj|kya|kaise|kyun|nahi|nahin|zaroor|bilkul|kar|karna|karne|karti|karta|karungi|bataungi|dungi|lungi|aaungi|jaungi|raha|rahi|ja|aa|de|le|bata|samajh|samajhti|samjhi|khush|urfi|ilyas)\b/gi;

// Common multi-word Roman Urdu / Pakistani greetings & phrases
const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bassalam[\s-]*o[\s-]*alaikum\b/gi, 'as-salaam o alaikum'],
  [/\bwa[\s-]*alaikum[\s-]*assalam\b/gi, 'wa-alaikum as-salaam'],
  [/\bkhuda\s+hafiz\b/gi, 'khudaa haafiz'],
  [/\ballah\s+hafiz\b/gi, 'Allaah haafiz'],
  [/\bin\s*sha\s*allah\b|\binshaallah\b/gi, 'in-shaa-Allaah'],
  [/\bma\s*sha\s*allah\b|\bmashallah\b/gi, 'maa-shaa-Allaah'],
  [/\bal\s*hamdu\s*lillah\b|\balhamdulillah\b/gi, 'al-hamdu-lillaah'],
  [/\bsubhan\s*allah\b|\bsubhanallah\b/gi, 'sub-haan-Allaah'],
  [/\bbis\s*millah\b|\bbismillah\b/gi, 'bis-millaah'],
  [/\bbarah[\s-]*e[\s-]*karam\b|\bbrah[\s-]*e[\s-]*karam\b/gi, 'ba-raah-e-ka-ram'],
  [/\bji\s+bilkul\b/gi, 'jee, bil-kul'],
  [/\bji\s+haan\b/gi, 'jee, haan'],
  [/\bji\s+nahi\b/gi, 'jee, na-heen'],
  [/\bkoi\s+baat\s+nahi\b/gi, 'ko-ee baat na-heen'],
  [/\bkoi\s+masla\s+nahi\b/gi, 'ko-ee mas-laa na-heen'],
  [/\bkya\s+haal\s+hai\b/gi, 'kyaa haal hay'],
  [/\btheek\s+hoon\b/gi, 'theek hoon'],
  [/\btheek\s+hai\b/gi, 'theek hay'],
  [/\bkar\s+rahi\s+hoon\b/gi, 'kar ra-hee hoon'],
  [/\bbata\s+rahi\s+hoon\b/gi, 'ba-taa ra-hee hoon'],
  [/\bsun\s+rahi\s+hoon\b/gi, 'sun ra-hee hoon'],
  [/\bdekh\s+rahi\s+hoon\b/gi, 'daykh ra-hee hoon'],
  [/\bkhol\s+rahi\s+hoon\b/gi, 'khol ra-hee hoon'],
  [/\bmadad\s+kar\s+sakti\s+hoon\b/gi, 'ma-dad kar sak-tee hoon'],
];

// Single-word Roman Urdu phonetic respellings tuned for English/South-Asian SpeechSynthesis voices
const WORD_PHONETIC_MAP: Record<string, string> = {
  urfi: 'Oor-fee',
  ilyas: 'Il-yaas',
  mein: 'mayn',
  hun: 'hoon',
  hoon: 'hoon',
  hai: 'hay',
  hain: 'hayn',
  nahi: 'na-heen',
  nahin: 'na-heen',
  na: 'naa',
  haan: 'haan',
  ji: 'jee',
  aur: 'awr',
  se: 'say',
  say: 'say',
  ke: 'kay',
  kay: 'kay',
  ki: 'kee',
  ka: 'kaa',
  ko: 'ko',
  par: 'par',
  pe: 'pay',
  ya: 'yaa',
  ye: 'yay',
  yeh: 'yay',
  wo: 'woh',
  woh: 'woh',
  kya: 'kyaa',
  kyun: 'kyoon',
  kyon: 'kyoon',
  kyunki: 'kyoon-kay',
  kyonki: 'kyoon-kay',
  kyunke: 'kyoon-kay',
  kaun: 'kawn',
  kahan: 'ka-haan',
  yahan: 'ya-haan',
  wahan: 'wa-haan',
  kab: 'kab',
  kabhi: 'ka-bhee',
  kaise: 'kay-say',
  kaisa: 'kay-saa',
  kaisi: 'kay-see',
  kitna: 'kit-naa',
  kitni: 'kit-nee',
  kitne: 'kit-nay',
  jaise: 'jay-say',
  waise: 'way-say',
  jahan: 'ja-haan',
  mujhe: 'muj-hay',
  tujhe: 'tuj-hay',
  humhe: 'hum-hay',
  humain: 'ha-mayn',
  hamein: 'ha-mayn',
  humein: 'ha-mayn',
  unhe: 'un-hay',
  unhein: 'un-hayn',
  inhe: 'in-hay',
  inhein: 'in-hayn',
  tum: 'toom',
  tumhara: 'toom-haa-raa',
  tumhari: 'toom-haa-ree',
  tumhare: 'toom-haa-ray',
  aap: 'aap',
  aapka: 'aap-kaa',
  aapki: 'aap-kee',
  aapke: 'aap-kay',
  aapko: 'aap-ko',
  aapse: 'aap-say',
  mera: 'may-raa',
  meri: 'may-ree',
  mere: 'may-ray',
  tera: 'tay-raa',
  teri: 'tay-ree',
  tere: 'tay-ray',
  hamara: 'ha-maa-raa',
  humara: 'ha-maa-raa',
  hamari: 'ha-maa-ree',
  humari: 'ha-maa-ree',
  hamare: 'ha-maa-ray',
  humare: 'ha-maa-ray',
  apna: 'ap-naa',
  apni: 'ap-nee',
  apne: 'ap-nay',
  shukriya: 'shuk-riyaa',
  meherbani: 'meher-baa-nee',
  bohot: 'ba-hot',
  bahut: 'ba-hot',
  acha: 'ach-chaa',
  achha: 'ach-chaa',
  ache: 'ach-chay',
  achay: 'ach-chay',
  achi: 'ach-chee',
  theek: 'theek',
  thik: 'theek',
  bilkul: 'bil-kul',
  zaroor: 'za-roor',
  zarur: 'za-roor',
  zaroori: 'za-roo-ree',
  shayad: 'shaa-yad',
  shayed: 'shaa-yad',
  yaqeen: 'ya-qeen',
  yaqeenan: 'ya-qee-nan',
  waqt: 'waqt',
  madad: 'ma-dad',
  masla: 'mas-laa',
  maslay: 'mas-lay',
  hal: 'hal',
  khush: 'khush',
  khushi: 'khu-shee',
  udaas: 'u-daas',
  pareshan: 'pa-ray-shaan',
  fikar: 'fi-kar',
  subah: 'su-bah',
  shaam: 'shaam',
  raat: 'raat',
  dopehar: 'do-pe-har',
  aaj: 'aaj',
  kal: 'kal',
  parso: 'par-son',
  abhi: 'a-bhee',
  phir: 'phir',
  dobara: 'do-baa-raa',
  lekin: 'lay-kin',
  magar: 'ma-gar',
  agar: 'a-gar',
  taake: 'taa-kay',
  yaani: 'yaa-nee',
  matlab: 'mat-lab',
  chahiye: 'chaa-hi-yay',
  chahta: 'chaah-taa',
  chahti: 'chaah-tee',
  chahte: 'chaah-tay',
  karein: 'ka-rayn',
  karain: 'ka-rayn',
  karo: 'ka-ro',
  karna: 'kar-naa',
  karne: 'kar-nay',
  karti: 'kar-tee',
  karta: 'kar-taa',
  karungi: 'ka-roon-gee',
  karoongi: 'ka-roon-gee',
  bataungi: 'ba-taa-oon-gee',
  bataoongi: 'ba-taa-oon-gee',
  dungi: 'doon-gee',
  doongi: 'doon-gee',
  lungi: 'loon-gee',
  loongi: 'loon-gee',
  aaungi: 'aa-oon-gee',
  jaungi: 'jaa-oon-gee',
  sunungi: 'su-noon-gee',
  dekhungi: 'day-khoon-gee',
  bhejungi: 'bhay-joon-gee',
  kholungi: 'kho-loon-gee',
  chahungi: 'chaa-hoon-gee',
  sakungi: 'sa-koon-gee',
  rakhti: 'rakh-tee',
  samajhti: 'sa-majh-tee',
  samjhi: 'sam-jhee',
  bolti: 'bol-tee',
  batati: 'ba-taa-tee',
  sunati: 'su-naa-tee',
  banati: 'ba-naa-tee',
  lagati: 'la-gaa-tee',
  chalti: 'chal-tee',
  rehti: 'reh-tee',
  milti: 'mil-tee',
  kehti: 'keh-tee',
  sochti: 'soch-tee',
  jaanti: 'jaan-tee',
  maanti: 'maan-tee',
  puchti: 'pooch-tee',
  likhti: 'likh-tee',
  parhti: 'parh-tee',
  hamesha: 'ha-may-shaa',
  hazir: 'haa-zir',
  dein: 'dayn',
  dain: 'dayn',
  lein: 'layn',
  lain: 'layn',
  raha: 'ra-haa',
  rahi: 'ra-hee',
  rahe: 'ra-hay',
  rahein: 'ra-hayn',
  sakta: 'sak-taa',
  sakti: 'sak-tee',
  sakte: 'sak-tay',
  chuka: 'chu-kaa',
  chuki: 'chu-kee',
  chuke: 'chu-kay',
  gaya: 'ga-yaa',
  gayi: 'ga-yee',
  gaye: 'ga-yay',
  batao: 'ba-tao',
  batayein: 'ba-taa-yen',
  batain: 'ba-taa-yen',
  samajh: 'sa-majh',
  samjho: 'sam-jho',
  samjhein: 'sam-jhayn',
  suno: 'su-no',
  suniye: 'su-ni-yay',
  dekho: 'day-kho',
  dekhein: 'day-khayn',
  zyada: 'zyaa-daa',
  ziyada: 'zyaa-daa',
  thoda: 'tho-raa',
  thora: 'tho-raa',
  thodi: 'tho-ree',
  thori: 'tho-ree',
  sirf: 'sirf',
  kuch: 'kuch',
  koi: 'ko-ee',
  pehle: 'peh-lay',
  baad: 'baad',
  saath: 'saath',
  liye: 'li-yay',
  liyay: 'li-yay',
  cheez: 'cheez',
  cheezein: 'chee-zayn',
  baat: 'baat',
  baatein: 'baa-tayn',
  waada: 'waa-daa',
  dost: 'dost',
  yaar: 'yaar',
  zindagi: 'zin-da-gee',
  dunya: 'dun-yaa',
  duniya: 'du-ni-yaa',
  jawab: 'ja-waab',
  sawal: 'sa-waal',
  foran: 'faw-ran',
  mashwara: 'mash-wa-raa',
  dua: 'du-aa',
  ameen: 'aa-meen',
  namoona: 'na-moo-naa',
  awaaz: 'aa-waaz',
  awaazein: 'aa-waa-zayn',
  qudrati: 'qud-ra-tee',
  saaf: 'saaf',
  behtareen: 'beh-ta-reen',
  asan: 'aa-saan',
  aasaan: 'aa-saan',
  mushkil: 'mush-kil',
  kholo: 'kho-lo',
  khol: 'khol',
  banao: 'ba-nao',
  lagao: 'la-gao',
  sunao: 'su-nao',
  bhejo: 'bhay-jo',
  likho: 'li-kho',
  parho: 'par-ho',
  padho: 'par-ho',
  ghar: 'ghar',
  paani: 'paa-nee',
  khana: 'khaa-naa',
  chai: 'chaa-ay',
  naam: 'naam',
  kaam: 'kaam',
  din: 'din',
  hafta: 'haf-taa',
  mahina: 'ma-hee-naa',
  saal: 'saal',
  maujood: 'maw-jood',
  tayyar: 'tay-yaar',
  mukammal: 'mu-kam-mal',
  jaari: 'jaa-ree',
  band: 'band',
  shuru: 'shu-roo',
  khatam: 'kha-tam',
  intezar: 'in-te-zaar',
  maafi: 'maa-fee',
  mazrat: 'maaz-rat',
  fajar: 'fa-jar',
  zuhr: 'zo-har',
  asar: 'a-sar',
  maghrib: 'magh-rib',
  isha: 'i-shaa',
};

// High-frequency Urdu script words mapped directly to clear Roman phonetic pronunciations
// used when the browser lacks a native ur-* voice so Urdu responses remain natural & intelligible.
const URDU_SCRIPT_WORD_MAP: Record<string, string> = {
  'السلام': 'as-salaam',
  'علیکم': 'o alaikum',
  'وعلیکم': 'wa-alaikum',
  'میں': 'mayn',
  'عُرفی': 'Oor-fee',
  'عرفی': 'Oor-fee',
  'الیاس': 'Il-yaas',
  'ہوں': 'hoon',
  'ہے': 'hay',
  'ہیں': 'hayn',
  'ہو': 'ho',
  'جی': 'jee',
  'ہاں': 'haan',
  'نہیں': 'na-heen',
  'کیسے': 'kay-say',
  'کیا': 'kyaa',
  'کیوں': 'kyoon',
  'کون': 'kawn',
  'کہاں': 'ka-haan',
  'کب': 'kab',
  'آپ': 'aap',
  'آپکا': 'aap-kaa',
  'آپکی': 'aap-kee',
  'آپکے': 'aap-kay',
  'میرا': 'may-raa',
  'میری': 'may-ree',
  'میرے': 'may-ray',
  'مجھے': 'muj-hay',
  'ہم': 'hum',
  'تم': 'toom',
  'اور': 'awr',
  'یا': 'yaa',
  'یہ': 'yay',
  'وہ': 'woh',
  'اس': 'is',
  'ان': 'un',
  'کا': 'kaa',
  'کی': 'kee',
  'کے': 'kay',
  'کو': 'ko',
  'سے': 'say',
  'پر': 'par',
  'تک': 'tak',
  'لیے': 'li-yay',
  'لئے': 'li-yay',
  'ساتھ': 'saath',
  'شکریہ': 'shuk-riyaa',
  'مہربانی': 'meher-baa-nee',
  'خدا': 'khu-daa',
  'حافظ': 'haa-fiz',
  'اللہ': 'Allaah',
  'انشاءاللہ': 'in-shaa-Allaah',
  'ماشاءاللہ': 'maa-shaa-Allaah',
  'الحمدللہ': 'al-hamdu-lillaah',
  'ٹھیک': 'theek',
  'اچھا': 'ach-chaa',
  'بالکل': 'bil-kul',
  'ضرور': 'za-roor',
  'بہت': 'ba-hot',
  'زیادہ': 'zyaa-daa',
  'تھوڑا': 'tho-raa',
  'ابھی': 'a-bhee',
  'پھر': 'phir',
  'لیکن': 'lay-kin',
  'مگر': 'ma-gar',
  'اگر': 'a-gar',
  'چاہیے': 'chaa-hi-yay',
  'مدد': 'ma-dad',
  'وقت': 'waqt',
  'صبح': 'su-bah',
  'شام': 'shaam',
  'رات': 'raat',
  'آج': 'aaj',
  'کل': 'kal',
  'آواز': 'aa-waaz',
  'قدرتی': 'qud-ra-tee',
  'نمونہ': 'na-moo-naa',
  'خوش': 'khush',
  'پریشان': 'pa-ray-shaan',
  'مسئلہ': 'mas-laa',
  'جواب': 'ja-waab',
  'سوال': 'sa-waal',
  'دوست': 'dost',
  'زندگی': 'zin-da-gee',
  'کریں': 'ka-rayn',
  'کرنا': 'kar-naa',
  'دیں': 'dayn',
  'بتائیں': 'ba-taa-yen',
  'سمجھ': 'sa-majh',
  'کوئی': 'ko-ee',
  'کچھ': 'kuch',
  'سب': 'sab',
  'پہلے': 'peh-lay',
  'بعد': 'baad',
};

const URDU_CHAR_MAP: Record<string, string> = {
  'آ': 'aa',
  'ا': 'a',
  'أ': 'a',
  'إ': 'i',
  'ب': 'b',
  'پ': 'p',
  'ت': 't',
  'ٹ': 't',
  'ث': 's',
  'ج': 'j',
  'چ': 'ch',
  'ح': 'h',
  'خ': 'kh',
  'د': 'd',
  'ڈ': 'd',
  'ذ': 'z',
  'ر': 'r',
  'ڑ': 'r',
  'ز': 'z',
  'ژ': 'zh',
  'س': 's',
  'ش': 'sh',
  'ص': 's',
  'ض': 'z',
  'ط': 't',
  'ظ': 'z',
  'ع': 'a',
  'غ': 'gh',
  'ف': 'f',
  'ق': 'q',
  'ک': 'k',
  'گ': 'g',
  'ل': 'l',
  'م': 'm',
  'ن': 'n',
  'ں': 'n',
  'و': 'o',
  'ؤ': 'o',
  'ہ': 'h',
  'ھ': 'h',
  'ۂ': 'h',
  'ۃ': 't',
  'ء': '',
  'ی': 'y',
  'ئ': 'y',
  'ے': 'ay',
  '۔': '.',
  '،': ',',
  '؟': '?',
  '؛': ';',
  // Diacritics
  '\u064E': 'a',
  '\u0650': 'i',
  '\u064F': 'u',
  '\u0652': '',
  '\u0651': '',
  '\u0670': 'aa',
};

export function detectSpeechScript(
  text: string,
  fallbackLanguage: UserLanguage = 'roman-ur'
): DetectedSpeechScript {
  if (URDU_SCRIPT_REGEX.test(text)) {
    return 'ur';
  }
  if (ROMAN_URDU_MARKERS.test(text)) {
    return 'roman-ur';
  }
  if (fallbackLanguage === 'ur') {
    return 'ur';
  }
  if (fallbackLanguage === 'roman-ur' || fallbackLanguage === 'roman-ps') {
    return 'roman-ur';
  }
  return 'en';
}

export function transliterateUrduWordToRoman(word: string): string {
  const stripped = word.replace(/[\u064B-\u065F\u0670]/g, '');
  if (URDU_SCRIPT_WORD_MAP[word]) return URDU_SCRIPT_WORD_MAP[word];
  if (URDU_SCRIPT_WORD_MAP[stripped]) return URDU_SCRIPT_WORD_MAP[stripped];

  let out = '';
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const mapped = URDU_CHAR_MAP[ch];
    if (mapped !== undefined) {
      if (ch === 'ی' && i === chars.length - 1) {
        out += 'ee';
      } else if (ch === 'ا' && i > 0) {
        out += 'aa';
      } else if (ch === 'و' && i === chars.length - 1) {
        out += 'o';
      } else if (ch === 'ہ' && i === chars.length - 1) {
        out += 'ah';
      } else {
        out += mapped;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

export function transliterateUrduScriptToRomanPhonetic(text: string): string {
  return text.replace(/[\u0600-\u06FF]+/g, (segment) => {
    return transliterateUrduWordToRoman(segment);
  });
}

/**
 * Optimizes Roman Urdu (and mixed Pakistani English / Urdu) text for natural browser SpeechSynthesis cadence.
 */
export function optimizeRomanUrduPhonetics(text: string): string {
  let result = text;

  // Apply multi-word phrase normalizations first
  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }

  // Context-aware replacement for "main" (Urdu pronoun "mayn" vs English adjective "main")
  result = result.replace(URDU_CONTEXT_FOR_MAIN_BEFORE, (m) =>
    m.replace(/\bmain\b/i, 'mayn')
  );
  result = result.replace(URDU_CONTEXT_FOR_MAIN_AFTER, (m) =>
    m.replace(/\bmain\b/i, 'mayn')
  );

  // Word-level Roman Urdu phonetic map
  result = result.replace(/\b([A-Za-z]+)\b/g, (word) => {
    const lower = word.toLowerCase();
    const replacement = WORD_PHONETIC_MAP[lower];
    if (!replacement) return word;
    return replacement;
  });

  // Add gentle conversational breath commas before Urdu clause connectors in longer sentences
  result = result.replace(
    /([^,;:.!?])\s+\b(lay-kin|ma-gar|kyoon-kay|taa-kay|yaa-nee)\b/gi,
    '$1, $2'
  );

  return result.replace(/\s+/g, ' ').trim();
}

/**
 * Prepares final speech text tuned to the chosen SpeechSynthesisVoice language.
 */
export function preparePhoneticSpeechText(
  text: string,
  script: DetectedSpeechScript,
  selectedVoiceLang?: string
): { spokenText: string; utteranceLang: string } {
  const voiceLangLower = (selectedVoiceLang || '').toLowerCase();
  const hasNativeUrduVoice = voiceLangLower.startsWith('ur');
  const hasNativeHindiVoice = voiceLangLower.startsWith('hi');

  if (script === 'ur') {
    if (hasNativeUrduVoice) {
      // Native Urdu voice handles Arabic/Nastaliq script directly; just ensure URFI/Ilyas sound right if present
      const normalized = text
        .replace(/۔/g, '. ')
        .replace(/،/g, ', ')
        .replace(/؟/g, '? ')
        .replace(/\bURFI\b/gi, 'عُرفی')
        .replace(/\bIlyas\b/gi, 'الیاس');
      return {
        spokenText: normalized.trim(),
        utteranceLang: selectedVoiceLang || 'ur-PK',
      };
    }

    // No native Urdu voice installed -> convert Urdu script segments into Roman Urdu phonetics
    // so South Asian / English SpeechSynthesis voices speak clearly instead of silently skipping Urdu script
    const bridged = transliterateUrduScriptToRomanPhonetic(text)
      .replace(/۔/g, '. ')
      .replace(/،/g, ', ')
      .replace(/؟/g, '? ');
    return {
      spokenText: optimizeRomanUrduPhonetics(bridged),
      utteranceLang: hasNativeHindiVoice ? 'hi-IN' : selectedVoiceLang || 'en-IN',
    };
  }

  if (script === 'roman-ur') {
    const phonetic = optimizeRomanUrduPhonetics(text);
    return {
      spokenText: phonetic,
      utteranceLang: selectedVoiceLang || 'en-PK',
    };
  }

  // English mode: still ensure URFI / Ilyas are pronounced smoothly
  const englishTuned = text
    .replace(/\bURFI\b/gi, 'Oor-fee')
    .replace(/\bIlyas\b/gi, 'Il-yaas');
  return {
    spokenText: englishTuned,
    utteranceLang: selectedVoiceLang || 'en-US',
  };
}

/**
 * Scores available SpeechSynthesis voices so URFI consistently selects the most natural
 * female Urdu / Pakistani English / South Asian voice available on the user's device.
 */
export function selectOptimalBrowserVoice(
  voices: SpeechSynthesisVoice[],
  script: DetectedSpeechScript,
  preferredVoiceName?: string
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const maleHints = [
    'male',
    'asad',
    'prabhat',
    'madhur',
    'ravi',
    'david',
    'mark',
    'daniel',
    'george',
    'ryan',
    'guy',
    'rishi',
    'alex',
    'fred',
  ];
  const femaleHints = [
    'female',
    'woman',
    'uzma',
    'gul',
    'neerja',
    'heera',
    'swara',
    'priya',
    'kavya',
    'lekha',
    'raveena',
    'veena',
    'sangeeta',
    'neha',
    'aditi',
    'aria',
    'jenny',
    'samantha',
    'zira',
    'sonia',
    'libby',
    'natasha',
    'hazel',
    'susan',
    'victoria',
    'karen',
  ];

  const isExplicitMale = (name: string) => {
    const n = name.toLowerCase();
    return maleHints.some((h) => n.includes(h)) && !n.includes('female');
  };

  const nonMaleVoices = voices.filter((v) => !isExplicitMale(v.name));
  const candidateVoices = nonMaleVoices.length > 0 ? nonMaleVoices : voices;

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -Infinity;

  for (const voice of candidateVoices) {
    const name = voice.name.toLowerCase();
    const lang = voice.lang.toLowerCase();
    let score = 0;

    // Prefer natural / online / neural voices over legacy offline robotic ones
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 35;
    if (name.includes('google') || name.includes('microsoft')) score += 15;
    if (name.includes('espeak') || name.includes('compact')) score -= 60;

    // Maintain URFI's female voice persona strictly
    if (femaleHints.some((h) => name.includes(h))) score += 60;
    if (isExplicitMale(name)) score -= 1000;

    // Explicit user preference bonus if the browser exposes a matching voice name
    if (preferredVoiceName && name.includes(preferredVoiceName.toLowerCase())) {
      score += 25;
    }

    if (script === 'ur') {
      if (lang.startsWith('ur-pk') || lang === 'ur') score += 140;
      else if (lang.startsWith('ur')) score += 125;
      else if (lang.startsWith('hi')) score += 70;
      else if (lang.startsWith('en-pk') || lang.startsWith('en-in')) score += 55;
      else if (lang.startsWith('en')) score += 20;
      else score -= 100;
    } else if (script === 'roman-ur') {
      // South Asian / Pakistani English & Hindi female voices handle Roman Urdu vowels far more naturally
      if (lang.startsWith('en-pk') || (lang.startsWith('en') && name.includes('pakistan'))) score += 130;
      else if (lang.startsWith('en-in') || (lang.startsWith('en') && name.includes('india'))) score += 115;
      else if (lang.startsWith('hi-in')) score += 90;
      else if (lang.startsWith('en-gb') || lang.startsWith('en-au')) score += 65;
      else if (lang.startsWith('en-us') || lang.startsWith('en')) score += 55;
      else if (lang.startsWith('ur')) score += 40; // Avoid pure Urdu voices for Romanized Latin letters unless no en-PK/en-IN
      else score -= 100;
    } else {
      if (lang.startsWith('en-pk') || lang.startsWith('en-in')) score += 75;
      else if (lang.startsWith('en-us') || lang.startsWith('en-gb')) score += 90;
      else if (lang.startsWith('en')) score += 70;
      else score -= 100;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

/**
 * Waits briefly for browser voices to finish loading asynchronously (common on Chrome/Android)
 * before returning the available SpeechSynthesisVoice list.
 */
export function getVoicesReady(timeoutMs = 220): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoicesChanged);
      resolve(window.speechSynthesis.getVoices());
    };
    const onVoicesChanged = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoicesChanged);
    setTimeout(finish, timeoutMs);
  });
}

/**
 * Splits long text into natural sentence/clause chunks so SpeechSynthesis maintains
 * expressive intonation and avoids Chrome's long-utterance cutoff bug.
 */
export function splitIntoSpeechChunks(text: string, maxLength = 175): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLength) return [cleaned];

  // Use lookbehind-free matching for full compatibility across older iOS/Android WebViews
  const rawSentences = cleaned.match(/[^.!?۔]+[.!?۔]*/g) || [cleaned];
  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxLength) {
      chunks.push(trimmed);
      continue;
    }

    // Sub-split overly long sentences at commas/semicolons or word boundaries
    const clauses = trimmed.match(/[^,;:]+[,;:]*/g) || [trimmed];
    let current = '';
    for (const clausePart of clauses) {
      const clause = clausePart.trim();
      if (!clause) continue;
      if (!current) {
        current = clause;
      } else if ((current + ' ' + clause).length <= maxLength) {
        current += ' ' + clause;
      } else {
        chunks.push(current);
        current = clause;
      }
    }
    if (current) {
      if (current.length <= maxLength) {
        chunks.push(current);
      } else {
        const words = current.split(' ');
        let buf = '';
        for (const w of words) {
          if (!buf) {
            buf = w;
          } else if ((buf + ' ' + w).length <= maxLength) {
            buf += ' ' + w;
          } else {
            chunks.push(buf);
            buf = w;
          }
        }
        if (buf) chunks.push(buf);
      }
    }
  }

  return chunks;
}

export function computePhoneticProsody(
  script: DetectedSpeechScript,
  rate: number,
  pitch: number
): { rate: number; pitch: number } {
  const clampedRate = Math.max(0.6, Math.min(1.6, rate));
  const clampedPitch = Math.max(0.5, Math.min(1.5, pitch));

  if (script === 'ur' || script === 'roman-ur') {
    // Slightly gentler pace & warm feminine pitch clarify Urdu/Roman Urdu syllables
    return {
      rate: Math.max(0.72, Math.min(1.45, clampedRate * 0.94)),
      pitch: Math.max(0.75, Math.min(1.35, clampedPitch < 0.98 ? clampedPitch : Math.max(clampedPitch, 1.05))),
    };
  }

  return {
    rate: clampedRate,
    pitch: clampedPitch,
  };
}
