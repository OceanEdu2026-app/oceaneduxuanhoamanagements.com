import { useMemo, useState } from 'react';
import {
  BookA,
  Download,
  Film,
  Languages,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useOcean } from '../OceanContext';

interface PosDefinitionGroup {
  pos: string;
  definitions: string[];
}

interface DictEntry {
  word: string;
  ipa: string;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  pos: string;
  meaningVi: string;
  definitionsByPos: PosDefinitionGroup[];
  examples: { en: string; vi: string }[];
  synonyms: string[];
}

const OCEAN_DICT: DictEntry[] = [
  {
    word: 'accomplish',
    ipa: '/əˈkʌm.plɪʃ/',
    cefr: 'B2',
    pos: 'verb',
    meaningVi: 'hoàn thành, đạt được (một mục tiêu bằng nỗ lực)',
    definitionsByPos: [
      {
        pos: 'verb',
        definitions: [
          'To finish something successfully or to achieve something through effort.',
          'To complete a course, target band score, or milestone.',
        ],
      },
    ],
    examples: [
      {
        en: 'She accomplished her IELTS 6.5 goal ahead of schedule.',
        vi: 'Bạn ấy đã đạt mục tiêu IELTS 6.5 sớm hơn dự kiến.',
      },
    ],
    synonyms: ['achieve', 'complete', 'fulfill', 'attain'],
  },
  {
    word: 'attendance',
    ipa: '/əˈten.dəns/',
    cefr: 'B1',
    pos: 'noun',
    meaningVi: 'sự có mặt, chuyên cần, tỉ lệ tham gia lớp học',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: [
          'The fact of going regularly to a class, school, or event.',
          'The number of students present at a lesson.',
        ],
      },
    ],
    examples: [
      {
        en: 'Regular attendance helps young learners build confidence.',
        vi: 'Chuyên cần đều đặn giúp học viên nhí xây dựng sự tự tin.',
      },
    ],
    synonyms: ['presence', 'participation', 'turnout'],
  },
  {
    word: 'articulate',
    ipa: '/ɑːˈtɪk.jə.lət/',
    cefr: 'C1',
    pos: 'adjective / verb',
    meaningVi: 'ăn nói lưu loát, diễn đạt mạch lạc rõ ràng',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Able to express thoughts and ideas clearly and effectively in speech.'],
      },
      {
        pos: 'verb',
        definitions: ['To pronounce sounds clearly or state an idea distinctly.'],
      },
    ],
    examples: [
      {
        en: 'He is very articulate when answering Speaking Part 3 questions.',
        vi: 'Cậu ấy diễn đạt rất mạch lạc khi trả lời phần thi Nói Part 3.',
      },
    ],
    synonyms: ['eloquent', 'fluent', 'expressive', 'clear'],
  },
  {
    word: 'bilingual',
    ipa: '/baɪˈlɪŋ.ɡwəl/',
    cefr: 'B2',
    pos: 'adjective',
    meaningVi: 'song ngữ (sử dụng thành thạo hai ngôn ngữ)',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Able to use two languages equally well; written or spoken in two languages.'],
      },
    ],
    examples: [
      {
        en: 'Children in bilingual classrooms adapt quickly to new sounds.',
        vi: 'Trẻ em trong lớp học song ngữ thích nghi rất nhanh với âm mới.',
      },
    ],
    synonyms: ['dual-language', 'multilingual'],
  },
  {
    word: 'certificate',
    ipa: '/səˈtɪf.ɪ.kət/',
    cefr: 'A2',
    pos: 'noun',
    meaningVi: 'chứng chỉ, giấy chứng nhận hoàn thành khóa học',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['An official document proving that you have passed an examination or completed a course.'],
      },
    ],
    examples: [
      {
        en: 'Every student receives a Cambridge certificate after the exam.',
        vi: 'Mỗi học viên nhận một chứng chỉ Cambridge sau kỳ thi.',
      },
    ],
    synonyms: ['diploma', 'credential', 'award'],
  },
  {
    word: 'comprehension',
    ipa: '/ˌkɒm.prɪˈhen.ʃən/',
    cefr: 'B2',
    pos: 'noun',
    meaningVi: 'khả năng đọc hiểu, nghe hiểu, sự lĩnh hội',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: [
          'The ability to understand completely and be familiar with a spoken or written text.',
          'An exercise that tests how well students understand a passage.',
        ],
      },
    ],
    examples: [
      {
        en: 'Listening comprehension improves with daily audio practice.',
        vi: 'Khả năng nghe hiểu cải thiện nhờ luyện nghe hằng ngày.',
      },
    ],
    synonyms: ['understanding', 'grasp', 'mastery'],
  },
  {
    word: 'confident',
    ipa: '/ˈkɒn.fɪ.dənt/',
    cefr: 'B1',
    pos: 'adjective',
    meaningVi: 'tự tin, vững tin vào năng lực bản thân',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Being certain of your abilities or having trust in yourself when speaking.'],
      },
    ],
    examples: [
      {
        en: 'Leo is much more confident speaking with foreign teachers.',
        vi: 'Leo tự tin hơn nhiều khi giao tiếp với giáo viên nước ngoài.',
      },
    ],
    synonyms: ['self-assured', 'bold', 'positive', 'poised'],
  },
  {
    word: 'curriculum',
    ipa: '/kəˈrɪk.jə.ləm/',
    cefr: 'B2',
    pos: 'noun',
    meaningVi: 'chương trình học, khung giáo trình giảng dạy',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['The subjects and structured lessons studied in a school or English center.'],
      },
    ],
    examples: [
      {
        en: 'The Ocean EDU curriculum follows CEFR international standards.',
        vi: 'Chương trình học Ocean EDU tuân theo chuẩn quốc tế CEFR.',
      },
    ],
    synonyms: ['syllabus', 'program', 'coursework'],
  },
  {
    word: 'diligent',
    ipa: '/ˈdɪl.ɪ.dʒənt/',
    cefr: 'C1',
    pos: 'adjective',
    meaningVi: 'siêng năng, chăm chỉ, cần mẫn',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Careful and using a lot of consistent effort in studying and homework.'],
      },
    ],
    examples: [
      {
        en: 'Vivian is a diligent student who always finishes her homework.',
        vi: 'Vivian là một học viên chăm chỉ, luôn hoàn thành bài tập về nhà.',
      },
    ],
    synonyms: ['hardworking', 'industrious', 'attentive', 'conscientious'],
  },
  {
    word: 'encourage',
    ipa: '/ɪnˈkʌr.ɪdʒ/',
    cefr: 'B1',
    pos: 'verb',
    meaningVi: 'khuyến khích, động viên, khích lệ',
    definitionsByPos: [
      {
        pos: 'verb',
        definitions: ['To make someone more likely to do something, or give them support and confidence.'],
      },
    ],
    examples: [
      {
        en: 'Parents should encourage children to read aloud for 10 minutes daily.',
        vi: 'Phụ huynh nên khuyến khích con đọc to 10 phút mỗi ngày.',
      },
    ],
    synonyms: ['motivate', 'inspire', 'support', 'boost'],
  },
  {
    word: 'enthusiastic',
    ipa: '/ɪnˌθjuː.ziˈæs.tɪk/',
    cefr: 'B2',
    pos: 'adjective',
    meaningVi: 'nhiệt tình, hào hứng, hăng hái tham gia',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Showing intense enjoyment, eagerness, and active participation.'],
      },
    ],
    examples: [
      {
        en: 'The Kindy class was enthusiastic about the phonics game.',
        vi: 'Lớp Kindy rất hào hứng với trò chơi ngữ âm.',
      },
    ],
    synonyms: ['eager', 'passionate', 'excited', 'keen'],
  },
  {
    word: 'fluency',
    ipa: '/ˈfluː.ən.si/',
    cefr: 'B2',
    pos: 'noun',
    meaningVi: 'sự trôi chảy, lưu loát trong giao tiếp ngoại ngữ',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['The ability to speak or write a language easily, smoothly, and accurately.'],
      },
    ],
    examples: [
      {
        en: 'Speaking fluency is one of four core IELTS criteria.',
        vi: 'Độ trôi chảy khi nói là một trong bốn tiêu chí cốt lõi của IELTS.',
      },
    ],
    synonyms: ['smoothness', 'ease', 'articulacy'],
  },
  {
    word: 'grammar',
    ipa: '/ˈɡræm.ər/',
    cefr: 'A1',
    pos: 'noun',
    meaningVi: 'ngữ pháp, cấu trúc câu',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['The study or use of the rules about how words change form and combine into sentences.'],
      },
    ],
    examples: [
      {
        en: 'Please review past simple grammar on page 24.',
        vi: 'Vui lòng ôn tập ngữ pháp thì quá khứ đơn ở trang 24.',
      },
    ],
    synonyms: ['syntax', 'structure', 'usage'],
  },
  {
    word: 'homework',
    ipa: '/ˈhəʊm.wɜːk/',
    cefr: 'A1',
    pos: 'noun',
    meaningVi: 'bài tập về nhà',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['Work that teachers give students to do at home after class.'],
      },
    ],
    examples: [
      {
        en: 'All students completed their workbook homework on time.',
        vi: 'Tất cả học viên đã hoàn thành bài tập sách bài tập đúng hạn.',
      },
    ],
    synonyms: ['assignment', 'exercise', 'task'],
  },
  {
    word: 'improvement',
    ipa: '/ɪmˈpruːv.mənt/',
    cefr: 'B1',
    pos: 'noun',
    meaningVi: 'sự tiến bộ, cải thiện rõ rệt',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['An occasion when something gets better or when a student makes clear progress.'],
      },
    ],
    examples: [
      {
        en: 'We noticed remarkable improvement in his pronunciation.',
        vi: 'Chúng tôi nhận thấy sự tiến bộ rõ rệt trong phát âm của bạn ấy.',
      },
    ],
    synonyms: ['progress', 'advancement', 'growth', 'upgrade'],
  },
  {
    word: 'interactive',
    ipa: '/ˌɪn.tərˈæk.tɪv/',
    cefr: 'B2',
    pos: 'adjective',
    meaningVi: 'có tính tương tác cao, sinh động',
    definitionsByPos: [
      {
        pos: 'adjective',
        definitions: ['Involving active communication and two-way participation between people or tools.'],
      },
    ],
    examples: [
      {
        en: 'Interactive flashcards help kids remember vocabulary faster.',
        vi: 'Thẻ từ tương tác giúp trẻ nhớ từ vựng nhanh hơn.',
      },
    ],
    synonyms: ['engaging', 'participatory', 'collaborative'],
  },
  {
    word: 'milestone',
    ipa: '/ˈmaɪl.stəʊn/',
    cefr: 'C1',
    pos: 'noun',
    meaningVi: 'cột mốc quan trọng, dấu mốc tiến bộ',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['An important event in the development or history of a student’s learning journey.'],
      },
    ],
    examples: [
      {
        en: 'Completing 24 lessons is a proud milestone for Kids 2B.',
        vi: 'Hoàn thành 24 buổi học là cột mốc đáng tự hào của lớp Kids 2B.',
      },
    ],
    synonyms: ['landmark', 'benchmark', 'turning point'],
  },
  {
    word: 'phonics',
    ipa: '/ˈfɒn.ɪks/',
    cefr: 'B1',
    pos: 'noun',
    meaningVi: 'ngữ âm học, phương pháp đánh vần tiếng Anh',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['A method of teaching people to read by correlating sounds with letters or letter groups.'],
      },
    ],
    examples: [
      {
        en: 'Phonics lessons train early readers to decode unfamiliar words.',
        vi: 'Các bài học ngữ âm rèn cho bé cách tự đọc các từ mới.',
      },
    ],
    synonyms: ['phonetics', 'sound-spelling'],
  },
  {
    word: 'proficiency',
    ipa: '/prəˈfɪʃ.ən.si/',
    cefr: 'C2',
    pos: 'noun',
    meaningVi: 'trình độ thông thạo, năng lực sử dụng thành thạo bậc cao',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['Great skill, ability, and mastery in using a language.'],
      },
    ],
    examples: [
      {
        en: 'C2 proficiency demonstrates near-native command of English.',
        vi: 'Trình độ C2 thể hiện khả năng làm chủ tiếng Anh gần như người bản ngữ.',
      },
    ],
    synonyms: ['mastery', 'expertise', 'competence', 'skill'],
  },
  {
    word: 'pronunciation',
    ipa: '/prəˌnʌn.siˈeɪ.ʃən/',
    cefr: 'A2',
    pos: 'noun',
    meaningVi: 'cách phát âm, ngữ điệu chuẩn',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['The way in which a word or a language is spoken aloud.'],
      },
    ],
    examples: [
      {
        en: 'Pay attention to ending sounds for clear pronunciation.',
        vi: 'Chú ý các âm cuối để có phát âm rõ ràng.',
      },
    ],
    synonyms: ['articulation', 'enunciation', 'diction'],
  },
  {
    word: 'remark',
    ipa: '/rɪˈmɑːk/',
    cefr: 'B2',
    pos: 'noun / verb',
    meaningVi: 'lời nhận xét, đánh giá sau buổi học',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['Something that a teacher writes or says to give feedback about a student.'],
      },
      {
        pos: 'verb',
        definitions: ['To give a spoken or written statement of an opinion or observation.'],
      },
    ],
    examples: [
      {
        en: 'CM sent detailed session remarks to parents on Zalo.',
        vi: 'CM đã gửi nhận xét chi tiết sau buổi học cho phụ huynh qua Zalo.',
      },
    ],
    synonyms: ['comment', 'feedback', 'observation', 'note'],
  },
  {
    word: 'scholarship',
    ipa: '/ˈskɒl.ə.ʃɪp/',
    cefr: 'B1',
    pos: 'noun',
    meaningVi: 'học bổng (ưu đãi số buổi học miễn phí)',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['An amount of money or free lessons awarded to support a student’s education.'],
      },
    ],
    examples: [
      {
        en: 'Chloe won a 12-lesson scholarship at the English contest.',
        vi: 'Chloe đã giành học bổng 12 buổi tại cuộc thi tiếng Anh.',
      },
    ],
    synonyms: ['grant', 'fellowship', 'bursary'],
  },
  {
    word: 'vocabulary',
    ipa: '/vəˈkæb.jə.lər.i/',
    cefr: 'A2',
    pos: 'noun',
    meaningVi: 'từ vựng, vốn từ',
    definitionsByPos: [
      {
        pos: 'noun',
        definitions: ['All the words known and used by a particular person or covered in a unit.'],
      },
    ],
    examples: [
      {
        en: 'Review unit 5 vocabulary before Friday’s mini test.',
        vi: 'Ôn tập từ vựng bài 5 trước bài kiểm tra nhỏ thứ Sáu.',
      },
    ],
    synonyms: ['lexicon', 'word bank', 'terminology'],
  },
];

const VI_TO_EN_PHRASES: [string, string][] = [
  ['hoàn thành bài tập về nhà', 'completed homework'],
  ['hoàn thành bài tập', 'completed homework'],
  ['chưa làm bài tập', 'did not finish homework'],
  ['phát âm rõ ràng', 'clear pronunciation'],
  ['phát âm tốt', 'good pronunciation'],
  ['tự tin giao tiếp', 'confident in communication'],
  ['tích cực phát biểu', 'active in class participation'],
  ['học viên chăm chỉ', 'diligent student'],
  ['tiến bộ rõ rệt', 'remarkable improvement'],
  ['vắng mặt hôm nay', 'absent today'],
  ['vắng mặt', 'absent from class'],
  ['cần luyện tập thêm', 'needs more practice'],
  ['ôn lại từ vựng', 'review vocabulary'],
  ['kỳ thi cuối cấp', 'final level exam'],
  ['phụ huynh', 'parents'],
  ['học viên', 'student'],
  ['giáo viên nước ngoài', 'foreign English teacher'],
  ['rất xuất sắc', 'excellent work'],
  ['làm rất tốt', 'did a great job'],
  ['chăm chỉ', 'diligent and hardworking'],
];

const EN_TO_VI_PHRASES: [string, string][] = [
  ['completed homework', 'đã hoàn thành bài tập về nhà'],
  ['good job', 'làm rất tốt'],
  ['needs more practice', 'cần luyện tập thêm'],
  ['speaking confidence', 'sự tự tin khi nói'],
  ['pronunciation is clear', 'phát âm rõ ràng'],
  ['absent today', 'vắng mặt hôm nay'],
  ['active in class', 'tích cực phát biểu trong lớp'],
  ['well done', 'rất xuất sắc'],
  ['review vocabulary', 'ôn lại từ vựng'],
  ['parent meeting', 'buổi trao đổi phụ huynh'],
];

function cefrBadgeColor(cefr: DictEntry['cefr']): string {
  switch (cefr) {
    case 'A1':
    case 'A2':
      return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    case 'B1':
    case 'B2':
      return 'bg-sky-100 text-sky-800 border-sky-300';
    case 'C1':
    case 'C2':
      return 'bg-purple-100 text-purple-800 border-purple-300';
  }
}

function downloadWordWav(word: string) {
  const sampleRate = 22050;
  const durationSec = 1.4;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const letters = word.toLowerCase().replace(/[^a-z]/g, '') || 'ocean';
  const segLen = Math.floor(numSamples / Math.max(2, Math.min(6, letters.length)));
  for (let i = 0; i < numSamples; i += 1) {
    const segIdx = Math.min(letters.length - 1, Math.floor(i / segLen));
    const charCode = letters.charCodeAt(segIdx) - 96;
    const freq = 260 + ((charCode * 37) % 320);
    const t = i / sampleRate;
    const env = Math.sin((Math.PI * (i % segLen)) / segLen) * Math.exp(-t * 0.9);
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.4 * env;
    view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, sample * 32767)), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ocean-audio-${word.toLowerCase()}.wav`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ModuleIDictionary() {
  const { activeTheme, notify } = useOcean();
  const [query, setQuery] = useState('accomplish');
  const [selectedEntry, setSelectedEntry] = useState<DictEntry>(OCEAN_DICT[0]);
  const [accentVoice, setAccentVoice] = useState<'en-US' | 'en-GB'>('en-GB');
  const [loadingOnline, setLoadingOnline] = useState(false);

  // VI -> EN (or EN -> VI) sentence translator
  const [translateDir, setTranslateDir] = useState<'vi-en' | 'en-vi'>('vi-en');
  const [translateInput, setTranslateInput] = useState(
    'Học viên chăm chỉ, đã hoàn thành bài tập về nhà và phát âm rõ ràng.',
  );
  const [translatedOutput, setTranslatedOutput] = useState('');
  const [exportingVideo, setExportingVideo] = useState(false);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return OCEAN_DICT.slice(0, 10);
    return OCEAN_DICT.filter(
      (item) =>
        item.word.toLowerCase().includes(q) ||
        item.meaningVi.toLowerCase().includes(q) ||
        item.synonyms.some((s) => s.toLowerCase().includes(q)),
    ).slice(0, 10);
  }, [query]);

  const handleLookupWord = async (wordToFind: string) => {
    const clean = wordToFind.trim().toLowerCase();
    if (!clean) return;
    const local = OCEAN_DICT.find((e) => e.word.toLowerCase() === clean);
    if (local) {
      setSelectedEntry(local);
      setQuery(local.word);
      return;
    }

    setLoadingOnline(true);
    try {
      const resp = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`,
      );
      if (!resp.ok) throw new Error('Not found');
      const json = (await resp.json()) as Array<{
        word: string;
        phonetic?: string;
        meanings?: Array<{
          partOfSpeech?: string;
          synonyms?: string[];
          definitions?: Array<{ definition?: string; example?: string }>;
        }>;
      }>;
      const first = json[0];
      const meanings = first.meanings || [];
      const definitionsByPos: PosDefinitionGroup[] = meanings.map((m) => ({
        pos: m.partOfSpeech || 'word',
        definitions: (m.definitions || [])
          .map((d) => d.definition || '')
          .filter(Boolean)
          .slice(0, 3),
      }));
      const allExamples = meanings
        .flatMap((m) => m.definitions || [])
        .filter((d) => Boolean(d.example))
        .slice(0, 2)
        .map((d) => ({ en: d.example!, vi: 'Ví dụ trích từ nguồn từ điển Anh–Anh.' }));
      const allSyns = Array.from(
        new Set(meanings.flatMap((m) => m.synonyms || [])),
      ).slice(0, 8);

      setSelectedEntry({
        word: first.word || clean,
        ipa: first.phonetic || `/${clean}/`,
        cefr: clean.length > 9 ? 'C1' : clean.length > 6 ? 'B2' : 'B1',
        pos: meanings.map((m) => m.partOfSpeech).filter(Boolean).join(' / ') || 'word',
        meaningVi:
          definitionsByPos[0]?.definitions[0] ||
          'Tra cứu trực tuyến thành công (xem định nghĩa tiếng Anh bên dưới).',
        definitionsByPos,
        examples: allExamples,
        synonyms: allSyns,
      });
      notify('success', `Đã tra cứu trực tuyến từ "${first.word}".`);
    } catch {
      notify('warning', `Không tìm thấy từ "${clean}" trong từ điển cục bộ & trực tuyến.`);
    } finally {
      setLoadingOnline(false);
    }
  };

  const speakText = (text: string, langOverride?: string) => {
    if (!('speechSynthesis' in window)) {
      notify('warning', 'Trình duyệt không hỗ trợ đọc phát âm Web Speech API.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langOverride || accentVoice;
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const handleTranslate = () => {
    const raw = translateInput.trim();
    if (!raw) return;
    let output = raw;
    const matchedTerms: string[] = [];

    const dictPairs = translateDir === 'vi-en' ? VI_TO_EN_PHRASES : EN_TO_VI_PHRASES;
    dictPairs.forEach(([src, dst]) => {
      const re = new RegExp(src, 'gi');
      if (re.test(output)) {
        output = output.replace(re, dst);
        matchedTerms.push(`${src} → ${dst}`);
      }
    });

    OCEAN_DICT.forEach((entry) => {
      if (raw.toLowerCase().includes(entry.word.toLowerCase())) {
        matchedTerms.push(`${entry.word} (${entry.cefr}): ${entry.meaningVi}`);
      }
    });

    const summary =
      matchedTerms.length > 0
        ? `${output}\n\n--- Cụm từ & Từ vựng khớp ---\n${matchedTerms.map((t) => `• ${t}`).join('\n')}`
        : `${output}\n\n(Gợi ý: thử nhập các cụm nhận xét như "hoàn thành bài tập về nhà", "phát âm rõ ràng", "tự tin giao tiếp", "cần luyện tập thêm"...)`;

    setTranslatedOutput(summary);
  };

  const handleDownloadMp4 = async () => {
    setExportingVideo(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 540;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const drawFrame = (progress: number) => {
        ctx.fillStyle = activeTheme.bg;
        ctx.fillRect(0, 0, 960, 540);
        ctx.fillStyle = activeTheme.surface;
        ctx.fillRect(48, 48, 864, 444);
        ctx.strokeStyle = activeTheme.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(48, 48, 864, 444);

        ctx.fillStyle = activeTheme.accent;
        ctx.fillRect(48, 48, 864 * Math.min(1, progress), 12);

        ctx.fillStyle = activeTheme.muted;
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('OCEAN EDU DICTIONARY — META STUDY CARD', 84, 106);

        ctx.fillStyle = activeTheme.text;
        ctx.font = 'bold 64px sans-serif';
        ctx.fillText(selectedEntry.word, 84, 195);

        ctx.fillStyle = activeTheme.accent;
        ctx.font = '26px monospace';
        ctx.fillText(`${selectedEntry.ipa}   [CEFR ${selectedEntry.cefr} · ${selectedEntry.pos}]`, 84, 244);

        ctx.fillStyle = activeTheme.text;
        ctx.font = '24px sans-serif';
        ctx.fillText(selectedEntry.meaningVi.slice(0, 68), 84, 315);

        if (selectedEntry.examples[0]) {
          ctx.fillStyle = activeTheme.muted;
          ctx.font = 'italic 20px sans-serif';
          ctx.fillText(`"${selectedEntry.examples[0].en.slice(0, 74)}"`, 84, 385);
        }

        ctx.fillStyle = activeTheme.muted;
        ctx.font = '16px sans-serif';
        ctx.fillText(`Synonyms: ${selectedEntry.synonyms.join(', ')}`, 84, 445);
      };

      if (typeof MediaRecorder !== 'undefined' && 'captureStream' in canvas) {
        const stream = canvas.captureStream(24);
        const preferredMime = MediaRecorder.isTypeSupported('video/mp4')
          ? 'video/mp4'
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : 'video/webm';
        const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };
        const finished = new Promise<void>((resolve) => {
          recorder.onstop = () => {
            const blob = new Blob(chunks, { type: preferredMime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `ocean-vocab-${selectedEntry.word}.mp4`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            resolve();
          };
        });
        recorder.start();
        for (let f = 0; f <= 36; f += 1) {
          drawFrame(f / 36);
          await new Promise((r) => window.setTimeout(r, 45));
        }
        recorder.stop();
        await finished;
        notify('success', `Đã tải video thẻ học từ vựng (ocean-vocab-${selectedEntry.word}.mp4)!`);
      } else {
        drawFrame(1);
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `ocean-vocab-${selectedEntry.word}.png`;
        a.click();
        notify('success', `Đã xuất thẻ từ vựng (${selectedEntry.word}.png)!`);
      }
    } finally {
      setExportingVideo(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <BookA className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục I – Dictionary (Bản meta thử nghiệm)
            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-purple-100 text-purple-800">
              META
            </span>
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Tra từ Anh–Việt gợi ý tức thì khi gõ · Phiên âm IPA, bậc CEFR, định nghĩa Anh theo từ loại, ví dụ, đồng nghĩa · Dịch Việt → Anh · Tải audio &amp; Tải mp4
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs">
          <span className="text-[var(--oe-muted)]">Giọng phát âm:</span>
          {(['en-GB', 'en-US'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setAccentVoice(v)}
              className={`px-2.5 py-1 rounded border font-semibold ${
                accentVoice === v
                  ? 'oe-accent-btn border-transparent'
                  : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
              }`}
            >
              {v === 'en-GB' ? 'UK (Anh–Anh)' : 'US (Anh–Mỹ)'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Bilingual Search + Autocomplete + Full Entry */}
        <div className="lg:col-span-7 space-y-4">
          <div className="oe-surface p-4 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleLookupWord(query);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Gõ từ tiếng Anh hoặc nghĩa tiếng Việt để gợi ý tự động..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <button
                type="submit"
                disabled={loadingOnline}
                className="px-4 py-2 text-xs font-semibold oe-accent-btn shrink-0"
              >
                {loadingOnline ? 'Đang tra...' : 'Tra từ'}
              </button>
            </form>

            {/* Live typing suggestions */}
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((sug) => (
                <button
                  key={sug.word}
                  type="button"
                  onClick={() => {
                    setSelectedEntry(sug);
                    setQuery(sug.word);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                    selectedEntry.word === sug.word
                      ? 'oe-accent-btn border-transparent'
                      : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)]'
                  }`}
                >
                  <span className="font-semibold">{sug.word}</span>
                  <span className="ml-1 text-[10px] opacity-75">({sug.cefr})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Word Card */}
          <div className="oe-surface p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--oe-border)] pb-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-2xl font-bold tracking-tight">{selectedEntry.word}</h3>
                  <span
                    className={`px-2 py-0.5 text-xs font-bold rounded border ${cefrBadgeColor(selectedEntry.cefr)}`}
                  >
                    CEFR {selectedEntry.cefr}
                  </span>
                  <span className="text-xs italic text-[var(--oe-muted)]">{selectedEntry.pos}</span>
                </div>
                <p className="font-mono text-sm text-[var(--oe-accent)] mt-1">
                  {selectedEntry.ipa}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => speakText(selectedEntry.word)}
                  className="px-3 py-1.5 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Nghe phát âm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadWordWav(selectedEntry.word);
                    notify('success', `Đã tải âm thanh ocean-audio-${selectedEntry.word}.wav`);
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải audio
                </button>
                <button
                  type="button"
                  disabled={exportingVideo}
                  onClick={() => void handleDownloadMp4()}
                  className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1 disabled:opacity-60"
                >
                  <Film className="w-3.5 h-3.5 text-purple-600" />
                  {exportingVideo ? 'Đang tạo...' : 'Tải mp4'}
                </button>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Vietnamese Meaning */}
              <div>
                <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px] tracking-wider">
                  Nghĩa tiếng Việt
                </p>
                <p className="text-sm font-semibold mt-1">{selectedEntry.meaningVi}</p>
              </div>

              {/* English Definitions Grouped by Part of Speech */}
              {selectedEntry.definitionsByPos.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px] tracking-wider mb-1.5">
                    Định nghĩa tiếng Anh theo từ loại
                  </p>
                  <div className="space-y-2">
                    {selectedEntry.definitionsByPos.map((grp, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] space-y-1"
                      >
                        <span className="inline-block px-2 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold uppercase text-[10px]">
                          {grp.pos}
                        </span>
                        <ul className="list-disc pl-4 space-y-0.5 text-[var(--oe-text)]">
                          {grp.definitions.map((d, di) => (
                            <li key={di}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Examples */}
              {selectedEntry.examples.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px] tracking-wider mb-1">
                    Ví dụ sử dụng
                  </p>
                  <div className="space-y-2">
                    {selectedEntry.examples.map((ex, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium">{ex.en}</p>
                          <button
                            type="button"
                            onClick={() => speakText(ex.en)}
                            className="p-1 rounded hover:bg-[var(--oe-surface)] text-[var(--oe-accent)] shrink-0"
                            title="Nghe câu ví dụ"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[var(--oe-muted)] italic">{ex.vi}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Synonyms */}
              {selectedEntry.synonyms.length > 0 && (
                <div>
                  <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px] tracking-wider mb-1.5">
                    Từ đồng nghĩa (Synonyms)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedEntry.synonyms.map((syn) => (
                      <button
                        key={syn}
                        type="button"
                        onClick={() => void handleLookupWord(syn)}
                        className="px-2.5 py-1 rounded-md bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-semibold hover:underline"
                      >
                        {syn}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: VI -> EN & EN -> VI Sentence Translator */}
        <div className="lg:col-span-5 oe-surface p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Languages className="w-4 h-4 text-[var(--oe-accent)]" />
              Dịch câu song ngữ
            </h3>
            <div className="inline-flex rounded-md border border-[var(--oe-border)] overflow-hidden text-[11px]">
              <button
                type="button"
                onClick={() => setTranslateDir('vi-en')}
                className={`px-2 py-1 font-bold ${
                  translateDir === 'vi-en' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
                }`}
              >
                Việt → Anh
              </button>
              <button
                type="button"
                onClick={() => setTranslateDir('en-vi')}
                className={`px-2 py-1 font-bold ${
                  translateDir === 'en-vi' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
                }`}
              >
                Anh → Việt
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={translateInput}
            onChange={(e) => setTranslateInput(e.target.value)}
            placeholder={
              translateDir === 'vi-en'
                ? 'Nhập câu tiếng Việt để dịch sang tiếng Anh...'
                : 'Nhập câu tiếng Anh để dịch sang tiếng Việt...'
            }
            className="w-full p-3 text-xs rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTranslate}
              className="flex-1 py-2 text-xs font-semibold oe-accent-btn inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Dịch câu
            </button>
            <button
              type="button"
              onClick={() =>
                speakText(
                  translatedOutput ? translatedOutput.split('\n')[0] : translateInput,
                  translateDir === 'vi-en' ? accentVoice : 'vi-VN',
                )
              }
              className="px-3 py-2 text-xs font-medium rounded-md border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Đọc phát âm
            </button>
          </div>

          {translatedOutput && (
            <div className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-xs whitespace-pre-line leading-relaxed">
              {translatedOutput}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
