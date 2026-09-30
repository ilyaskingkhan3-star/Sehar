/**
 * Bidirectional Roman Urdu <-> Nastaliq Urdu script converter and transliteration utility.
 * Allows instant real-time conversion and rendering of chat messages between Roman Urdu and Nastaliq.
 */

export const isUrduScript = (text: string): boolean => {
  return /[\u0600-\u06FF]/.test(text);
};

// Common word dictionary for high-fidelity conversion
const ROMAN_TO_URDU_WORDS: Record<string, string> = {
  'aap': 'آپ',
  'ap': 'آپ',
  'apka': 'آپ کا',
  'aapka': 'آپ کا',
  'aapki': 'آپ کی',
  'apki': 'آپ کی',
  'aapke': 'آپ کے',
  'apke': 'آپ کے',
  'kaise': 'کیسے',
  'kaisi': 'کیسی',
  'kaisa': 'کیسا',
  'hain': 'ہیں',
  'hai': 'ہے',
  'main': 'میں',
  'me': 'میں',
  'mein': 'میں',
  'hoon': 'ہوں',
  'hun': 'ہوں',
  'ki': 'کی',
  'ka': 'کا',
  'ke': 'کے',
  'ko': 'کو',
  'se': 'سے',
  'par': 'پر',
  'pe': 'پہ',
  'tak': 'تک',
  'madad': 'مدد',
  'karna': 'کرنا',
  'kar': 'کر',
  'karti': 'کرتی',
  'karta': 'کرتا',
  'karte': 'کرتے',
  'karungi': 'کروں گی',
  'karenge': 'کریں گے',
  'karein': 'کریں',
  'kare': 'کرے',
  'sakta': 'سکتا',
  'sakti': 'سکتی',
  'sakte': 'سکتے',
  'sakti_hoon': 'سکتی ہوں',
  'shukriya': 'شکریہ',
  'salam': 'سلام',
  'assalamu': 'السلام',
  'assalam': 'السلام',
  'alaikum': 'علیکم',
  'wa': 'و',
  'kya': 'کیا',
  'kyun': 'کیوں',
  'kab': 'کب',
  'kahan': 'کہاں',
  'kaun': 'کون',
  'kon': 'کون',
  'kis': 'کس',
  'kisi': 'کسی',
  'haal': 'حال',
  'theek': 'ٹھیک',
  'thik': 'ٹھیک',
  'acha': 'اچھا',
  'achi': 'اچھی',
  'ache': 'اچھے',
  'bohot': 'بہت',
  'bohat': 'بہت',
  'bht': 'بہت',
  'aaj': 'آج',
  'kal': 'کل',
  'parso': 'پرسوں',
  'mausam': 'موسم',
  'karachi': 'کراچی',
  'lahore': 'لاہور',
  'islamabad': 'اسلام آباد',
  'rawalpindi': 'راولپنڈی',
  'peshawar': 'پشاور',
  'quetta': 'کوئٹہ',
  'pakistan': 'پاکستان',
  'nam': 'نام',
  'naam': 'نام',
  'ilyas': 'الیاس',
  'urfi': 'عرفی',
  'ai': 'اے آئی',
  'jee': 'جی',
  'ji': 'جی',
  'haan': 'ہاں',
  'nahi': 'نہیں',
  'nahin': 'نہیں',
  'ye': 'یہ',
  'yeh': 'یہ',
  'wo': 'وہ',
  'woh': 'وہ',
  'is': 'اس',
  'us': 'اس',
  'in': 'ان',
  'un': 'ان',
  'batao': 'بتاؤ',
  'bataein': 'بتائیں',
  'bataungi': 'بتاؤں گی',
  'samajh': 'سمجھ',
  'gayi': 'گئی',
  'gaya': 'گیا',
  'gaye': 'گئے',
  'hazir': 'حاضر',
  'taiyar': 'تیار',
  'hukam': 'حکم',
  'dost': 'دوست',
  'sahulat': 'سہولت',
  'khabar': 'خبر',
  'khabrein': 'خبریں',
  'taza': 'تازہ',
  'tareen': 'ترین',
  'sawal': 'سوال',
  'jawab': 'جواب',
  'waqt': 'وقت',
  'shandar': 'شاندار',
  'khush': 'خوش',
  'aamdeed': 'آمدید',
  'khushamdeed': 'خوش آمدید',
  'roshni': 'روشنی',
  'tareekh': 'تاریخ',
  'soorat': 'صورت',
  'zaroor': 'ضرور',
  'behtareen': 'بہترین',
  'shuru': 'شروع',
  'khatam': 'ختم',
  'aage': 'آگے',
  'peeche': 'پیچھے',
  'upar': 'اوپر',
  'neeche': 'نیچے',
  'andar': 'اندر',
  'bahar': 'باہر',
  'saath': 'ساتھ',
  'paas': 'پاس',
  'dur': 'دور',
  'naraaz': 'ناراض',
  'fikr': 'فکر',
  'mat': 'مت',
  'karein_mat': 'مت کریں',
};

// Build reverse dictionary
const URDU_TO_ROMAN_WORDS: Record<string, string> = {};
Object.entries(ROMAN_TO_URDU_WORDS).forEach(([roman, urdu]) => {
  if (!URDU_TO_ROMAN_WORDS[urdu]) {
    URDU_TO_ROMAN_WORDS[urdu] = roman;
  }
});

// Additional Urdu to Roman mappings
URDU_TO_ROMAN_WORDS['آپ'] = 'Aap';
URDU_TO_ROMAN_WORDS['کیسے'] = 'kaise';
URDU_TO_ROMAN_WORDS['کیسی'] = 'kaisi';
URDU_TO_ROMAN_WORDS['ہیں'] = 'hain';
URDU_TO_ROMAN_WORDS['ہے'] = 'hai';
URDU_TO_ROMAN_WORDS['میں'] = 'main';
URDU_TO_ROMAN_WORDS['ہوں'] = 'hoon';
URDU_TO_ROMAN_WORDS['مدد'] = 'madad';
URDU_TO_ROMAN_WORDS['کی'] = 'ki';
URDU_TO_ROMAN_WORDS['کا'] = 'ka';
URDU_TO_ROMAN_WORDS['کے'] = 'ke';
URDU_TO_ROMAN_WORDS['لیے'] = 'liye';
URDU_TO_ROMAN_WORDS['حاضر'] = 'hazir';
URDU_TO_ROMAN_WORDS['شکریہ'] = 'shukriya';
URDU_TO_ROMAN_WORDS['سلام'] = 'salam';
URDU_TO_ROMAN_WORDS['کیا'] = 'kya';
URDU_TO_ROMAN_WORDS['حال'] = 'haal';
URDU_TO_ROMAN_WORDS['ٹھیک'] = 'theek';
URDU_TO_ROMAN_WORDS['بہت'] = 'bohot';
URDU_TO_ROMAN_WORDS['آج'] = 'aaj';
URDU_TO_ROMAN_WORDS['موسم'] = 'mausam';
URDU_TO_ROMAN_WORDS['الیاس'] = 'Ilyas';
URDU_TO_ROMAN_WORDS['عرفی'] = 'Urfi';
URDU_TO_ROMAN_WORDS['پاکستان'] = 'Pakistan';

/**
 * Converts Roman Urdu text to Nastaliq Urdu script
 */
export const romanToNastaliq = (text: string): string => {
  if (!text || isUrduScript(text)) return text;

  // Split keeping punctuation and whitespace
  const tokens = text.split(/([ \n\t.,?!:;()]+)/);

  const converted = tokens.map((token) => {
    if (!token || /^[ \n\t.,?!:;()]+$/.test(token)) return token;

    const lower = token.toLowerCase();
    if (ROMAN_TO_URDU_WORDS[lower]) {
      return ROMAN_TO_URDU_WORDS[lower];
    }

    // Phonetic fallback transliteration
    return transliterateWordToUrdu(lower);
  });

  return converted.join('');
};

/**
 * Converts Nastaliq Urdu script text to Roman Urdu
 */
export const nastaliqToRoman = (text: string): string => {
  if (!text || !isUrduScript(text)) return text;

  const tokens = text.split(/([ \n\t.,?!:;()،۔؟]+)/);

  const converted = tokens.map((token) => {
    if (!token || /^[ \n\t.,?!:;()،۔؟]+$/.test(token)) {
      // Map Urdu punctuation to standard
      if (token === '،') return ', ';
      if (token === '۔') return '. ';
      if (token === '؟') return '? ';
      return token;
    }

    if (URDU_TO_ROMAN_WORDS[token]) {
      return URDU_TO_ROMAN_WORDS[token];
    }

    return transliterateUrduToRoman(token);
  });

  const result = converted.join('');
  // Capitalize sentence start
  return result.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());
};

/**
 * Phonetic fallback for converting unknown Roman Urdu words to Urdu characters
 */
function transliterateWordToUrdu(word: string): string {
  let res = '';
  let i = 0;
  while (i < word.length) {
    const sub3 = word.substring(i, i + 3);
    const sub2 = word.substring(i, i + 2);
    const sub1 = word.substring(i, i + 1);

    if (sub3 === 'khh') { res += 'کھ'; i += 3; }
    else if (sub3 === 'ch') { res += 'چ'; i += 2; }
    else if (sub3 === 'sh') { res += 'ش'; i += 2; }
    else if (sub3 === 'kh') { res += 'خ'; i += 2; }
    else if (sub3 === 'gh') { res += 'غ'; i += 2; }
    else if (sub3 === 'th') { res += 'تھ'; i += 2; }
    else if (sub3 === 'dh') { res += 'دھ'; i += 2; }
    else if (sub3 === 'bh') { res += 'بھ'; i += 2; }
    else if (sub3 === 'ph') { res += 'پھ'; i += 2; }
    else if (sub3 === 'jh') { res += 'جھ'; i += 2; }
    else if (sub3 === 'aa' || sub2 === 'aa') { res += i === 0 ? 'آ' : 'ا'; i += 2; }
    else if (sub2 === 'ee') { res += 'ی'; i += 2; }
    else if (sub2 === 'oo') { res += 'و'; i += 2; }
    else if (sub1 === 'a') { res += i === 0 ? 'ا' : 'ا'; i++; }
    else if (sub1 === 'b') { res += 'ب'; i++; }
    else if (sub1 === 'p') { res += 'پ'; i++; }
    else if (sub1 === 't') { res += 'ت'; i++; }
    else if (sub1 === 'j') { res += 'ج'; i++; }
    else if (sub1 === 'c') { res += 'ک'; i++; }
    else if (sub1 === 'd') { res += 'د'; i++; }
    else if (sub1 === 'r') { res += 'ر'; i++; }
    else if (sub1 === 'z') { res += 'ز'; i++; }
    else if (sub1 === 's') { res += 'س'; i++; }
    else if (sub1 === 'f') { res += 'ف'; i++; }
    else if (sub1 === 'q') { res += 'ق'; i++; }
    else if (sub1 === 'k') { res += 'ک'; i++; }
    else if (sub1 === 'g') { res += 'گ'; i++; }
    else if (sub1 === 'l') { res += 'ل'; i++; }
    else if (sub1 === 'm') { res += 'م'; i++; }
    else if (sub1 === 'n') { res += 'ن'; i++; }
    else if (sub1 === 'w' || sub1 === 'v') { res += 'و'; i++; }
    else if (sub1 === 'h') { res += 'ہ'; i++; }
    else if (sub1 === 'y' || sub1 === 'i') { res += 'ی'; i++; }
    else if (sub1 === 'o' || sub1 === 'u') { res += 'و'; i++; }
    else { res += sub1; i++; }
  }
  return res;
}

/**
 * Phonetic fallback for converting unknown Urdu words to Roman letters
 */
function transliterateUrduToRoman(word: string): string {
  const charMap: Record<string, string> = {
    'آ': 'aa', 'ا': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ٹ': 't', 'ث': 's',
    'ج': 'j', 'چ': 'ch', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ڈ': 'd', 'ذ': 'z',
    'ر': 'r', 'ڑ': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
    'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q',
    'ک': 'k', 'گ': 'g', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ں': 'n', 'و': 'o',
    'ہ': 'h', 'ھ': 'h', 'ء': '', 'ی': 'i', 'ے': 'e', 'ۃ': 't'
  };

  let res = '';
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    res += charMap[ch] !== undefined ? charMap[ch] : ch;
  }
  return res;
}

/**
 * Formats a message's text based on the active target script mode
 */
export const formatMessageForScriptMode = (
  text: string,
  targetMode: 'roman' | 'nastaliq'
): string => {
  if (!text) return text;
  const isUrdu = isUrduScript(text);

  if (targetMode === 'nastaliq' && !isUrdu) {
    return romanToNastaliq(text);
  }

  if (targetMode === 'roman' && isUrdu) {
    return nastaliqToRoman(text);
  }

  return text;
};
