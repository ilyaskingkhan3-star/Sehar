import React, { useState, useRef } from 'react';
import { FileUp, FileText, Sparkles, HelpCircle, Check, Copy, Volume2, X } from 'lucide-react';
import { UserProfile } from '../types';
import { analyzeDocument } from '../services/geminiService';
import { speakText } from '../services/speechService';

interface DocumentAssistantViewProps {
  profile: UserProfile;
}

export const DocumentAssistantView: React.FC<DocumentAssistantViewProps> = ({ profile }) => {
  const [fileData, setFileData] = useState<{ name: string; content: string; size: number } | null>(null);
  const [customQuestion, setCustomQuestion] = useState('');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isUrdu = profile.language === 'ur';
  const isRoman = profile.language === 'roman-ur';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      setFileData({
        name: file.name,
        content: text,
        size: file.size,
      });
      setAnalysis(null);
    };
    reader.readAsText(file);
  };

  const handleRunAnalysis = async (queryPrompt?: string) => {
    if (!fileData || isLoading) return;

    setIsLoading(true);
    setAnalysis(null);
    try {
      const res = await analyzeDocument({
        content: fileData.content,
        filename: fileData.name,
        query: queryPrompt || customQuestion,
        profile,
      });
      setAnalysis(res);

      if (profile.autoSpeak) {
        speakText(res, profile.language, profile.voice, profile.speechRate || 1.0);
      }
    } catch (e) {
      setAnalysis(
        isUrdu
          ? 'معذرت، فائل کا جائزہ لینے میں دشواری پیش آئی ہے۔'
          : 'Failed to analyze document.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!analysis) return;
    navigator.clipboard.writeText(analysis);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 py-4 space-y-6">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".txt,.md,.csv,.json,.doc,.docx,.pdf,.log"
        className="hidden"
      />

      {!fileData ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[var(--urfi-border)] hover:border-[var(--urfi-accent)] rounded-3xl p-8 sm:p-10 text-center cursor-pointer bg-[var(--urfi-card)] transition-colors space-y-4 group"
        >
          <div className="w-16 h-16 rounded-full bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)] flex items-center justify-center mx-auto group-hover:scale-105 transition-transform">
            <FileUp className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--urfi-text)]">
              {isUrdu ? 'دستاویز یا فائل اپلوڈ کریں' : isRoman ? 'Document ya file upload karein' : 'Upload Document or File'}
            </h3>
            <p className="text-xs text-[var(--urfi-text-muted)] mt-1">
              Supports TXT, MD, CSV, JSON, Notes, Reports &amp; PDFs
            </p>
          </div>
          <button
            type="button"
            className="min-h-[44px] px-5 py-2 rounded-xl font-semibold text-xs bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-all inline-flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isUrdu ? 'فائل منتخب کریں' : 'Choose Document'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="p-5 sm:p-6 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-[var(--urfi-accent-soft)] text-[var(--urfi-accent)]">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-[var(--urfi-text)]">{fileData.name}</h4>
                  <span className="text-[11px] text-[var(--urfi-text-muted)] font-mono">
                    {Math.round(fileData.size / 1024)} KB · {fileData.content.length} characters
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFileData(null);
                  setAnalysis(null);
                }}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] rounded-full hover:bg-[var(--urfi-surface)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleRunAnalysis('Please provide a concise executive summary and key findings of this document in Urdu/Roman Urdu.')}
                disabled={isLoading}
                className="min-h-[44px] p-3 rounded-xl bg-[var(--urfi-surface)] hover:border-[var(--urfi-accent)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] text-left font-medium transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--urfi-accent)] shrink-0" />
                <span>{isUrdu ? 'مکمل خلاصہ (Executive Summary)' : 'Executive Summary'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunAnalysis('Extract all important action items, tasks, and deadlines from this file.')}
                disabled={isLoading}
                className="min-h-[44px] p-3 rounded-xl bg-[var(--urfi-surface)] hover:border-[var(--urfi-accent)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] text-left font-medium transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--urfi-accent)] shrink-0" />
                <span>{isUrdu ? 'اہم ایکشن پوائنٹس نکالیں' : 'Extract Action Items'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleRunAnalysis('Explain the main concepts and key facts in simple everyday language.')}
                disabled={isLoading}
                className="min-h-[44px] p-3 rounded-xl bg-[var(--urfi-surface)] hover:border-[var(--urfi-accent)] border border-[var(--urfi-border)] text-xs text-[var(--urfi-text)] text-left font-medium transition-colors flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--urfi-accent)] shrink-0" />
                <span>{isUrdu ? 'آسان الفاظ میں سمجھائیں' : 'Explain in Simple Words'}</span>
              </button>
            </div>

            <div className="flex gap-2 pt-2">
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder={isUrdu ? 'اس فائل کے بارے میں کوئی مخصوص سوال پوچھیں...' : 'Ask specific question about this document...'}
                className="flex-1 min-h-[44px] bg-[var(--urfi-input)] border border-[var(--urfi-border)] rounded-xl px-3 py-2 text-xs text-[var(--urfi-text)] placeholder:text-[var(--urfi-text-muted)] outline-none focus:border-[var(--urfi-accent)]"
              />
              <button
                type="button"
                onClick={() => handleRunAnalysis()}
                disabled={isLoading || !customQuestion.trim()}
                className="min-h-[44px] px-4 py-2 rounded-xl font-semibold text-xs bg-[var(--urfi-accent)] hover:bg-[var(--urfi-accent-hover)] text-[var(--urfi-accent-contrast)] transition-all cursor-pointer disabled:opacity-50"
              >
                {isLoading ? '...' : isUrdu ? 'دریافت' : 'Analyze'}
              </button>
            </div>
          </div>

          {isLoading && (
            <div className="p-8 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] text-center space-y-3">
              <Sparkles className="w-7 h-7 mx-auto text-[var(--urfi-accent)] animate-spin" />
              <p className="text-xs text-[var(--urfi-text-muted)]">
                {isUrdu ? 'عرفی فائل کا تجزیہ کر رہی ہے...' : 'Analyzing document content...'}
              </p>
            </div>
          )}

          {analysis && (
            <div className="p-5 sm:p-6 rounded-3xl bg-[var(--urfi-card)] border border-[var(--urfi-border)] shadow-lg space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--urfi-border-subtle)] pb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--urfi-accent)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isUrdu ? 'دستاویز کا جائزہ' : 'Document Insights'}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakText(analysis, profile.language, profile.voice, profile.speechRate || 1.0)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                    title="Speak"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--urfi-text-muted)] hover:text-[var(--urfi-text)] cursor-pointer"
                    title="Copy"
                  >
                    {copied ? <Check className="w-4 h-4 text-[var(--urfi-accent)]" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="text-sm leading-relaxed text-[var(--urfi-text)] whitespace-pre-wrap">
                {analysis}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DocumentAssistantView;
