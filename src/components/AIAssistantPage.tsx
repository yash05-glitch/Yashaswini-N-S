import React, { useEffect, useState } from 'react';
import { FileCheck2, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { AppLanguage, SoilReport } from '../types/soilcare.ts';

interface AIAssistantPageProps {
  initialReportCode?: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  groundedReportCode?: string | null;
}

const SUGGESTED_PROMPTS: Record<AppLanguage, string[]> = {
  en: [
    'Explain my Soil pH and Electrical Conductivity in simple words.',
    'What do my Nitrogen, Phosphorus, and Potassium numbers mean?',
    'Which crops are most suitable based on this soil report?',
    'How can I safely improve Organic Carbon on my farm?',
  ],
  kn: [
    'ನನ್ನ ಮಣ್ಣಿನ pH ಮತ್ತು EC ಫಲಿತಾಂಶವನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಿ.',
    'ನನ್ನ ವರದಿಯಲ್ಲಿರುವ N, P, K ಪೋಷಕಾಂಶಗಳ ಅರ್ಥವೇನು?',
    'ಈ ಮಣ್ಣಿನ ವರದಿಯ ಪ್ರಕಾರ ಯಾವ ಬೆಳೆಗಳು ಸೂಕ್ತವಾಗಿವೆ?',
    'ಮಣ್ಣಿನಲ್ಲಿ ಸಾವಯವ ಇಂಗಾಲವನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಹೇಗೆ ಹೆಚ್ಚಿಸುವುದು?',
  ],
};

export const AIAssistantPage: React.FC<AIAssistantPageProps> = ({ initialReportCode = '' }) => {
  const { user, language, setLanguage, apiFetch } = useAuth();
  const [reports, setReports] = useState<SoilReport[]>([]);
  const [selectedReportCode, setSelectedReportCode] = useState(initialReportCode || 'RPT-2026-8801');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      apiFetch('/api/reports')
        .then((r) => (r.ok ? r.json() : { reports: [] }))
        .then((d) => {
          const list: SoilReport[] = d.reports || [];
          setReports(list);
          if (!initialReportCode && list.length > 0) {
            setSelectedReportCode(list[0].reportCode);
          }
        })
        .catch(() => {});
    } else {
      fetch('/api/reports/RPT-2026-8801')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.report) setReports([d.report]);
        })
        .catch(() => {});
    }
  }, [user, apiFetch, initialReportCode]);

  const selectedReport = reports.find((r) => r.reportCode === selectedReportCode) || null;

  const sendQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || sending) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', content: clean }];
    setMessages(nextHistory);
    setQuestion('');
    setSending(true);
    setError('');

    try {
      const res = await apiFetch('/api/ai-assistant', {
        method: 'POST',
        body: JSON.stringify({
          question: clean,
          language,
          reportCode: selectedReportCode || undefined,
          history: nextHistory.slice(-6),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI Assistant could not respond.');

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          groundedReportCode: data.groundedReportCode,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Soil Assistant.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#244333] tracking-tight">
            AI Soil Assistant (English & ಕನ್ನಡ)
          </h1>
          <p className="text-sm text-[#244333]/75 mt-1">
            Understand your verified soil test report, soil fertility, and safe agricultural guidance in simple language.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-[#244333]/15">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              language === 'en' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLanguage('kn')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              language === 'kn' ? 'bg-[#246B45] text-white' : 'text-[#244333]/75'
            }`}
          >
            ಕನ್ನಡ
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Attached Verified Report Context */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#246B45]">
              <FileCheck2 className="w-4 h-4" />
              <span>Attach Verified Soil Report</span>
            </div>

            <select
              value={selectedReportCode}
              onChange={(e) => setSelectedReportCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#244333]/20 text-sm bg-white"
            >
              <option value="">General Guidance (No Report Attached)</option>
              {reports.map((r) => (
                <option key={r.id} value={r.reportCode}>
                  {r.reportCode} — {r.cropTested} ({r.testingDate})
                </option>
              ))}
            </select>

            {selectedReport ? (
              <div className="p-3.5 rounded-xl bg-[#FAF8EF] border border-[#244333]/10 space-y-2 text-xs">
                <div className="font-semibold text-[#244333] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#246B45]" />
                  Lab-Confirmed Readings Attached
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono-num text-[#244333]/85 pt-1">
                  <div>pH: {selectedReport.phLevel}</div>
                  <div>EC: {selectedReport.ecDsM} dS/m</div>
                  <div>N: {selectedReport.nitrogenKgHa} kg/ha</div>
                  <div>P: {selectedReport.phosphorusKgHa} kg/ha</div>
                  <div>K: {selectedReport.potassiumKgHa} kg/ha</div>
                  <div>OC: {selectedReport.organicCarbonPct}%</div>
                </div>
                <div className="text-[11px] text-[#244333]/65 pt-1">
                  Lab: {selectedReport.labName}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#244333]/70">
                No verified report selected. Assistant will share general soil education without estimating farm readings.
              </p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-[#244333]/10 p-5 space-y-2.5">
            <h3 className="font-display font-bold text-sm text-[#244333]">Quick Questions</h3>
            <div className="space-y-2">
              {SUGGESTED_PROMPTS[language].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="w-full text-left p-2.5 rounded-lg bg-[#FAF8EF] hover:bg-[#246B45]/10 text-xs text-[#244333] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Chat Interface */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#244333]/10 flex flex-col h-[560px]">
          <div className="px-6 py-4 border-b border-[#244333]/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#246B45]" />
              <span className="font-display font-bold text-sm text-[#244333]">
                SoilCare Agronomy Guide ({language === 'kn' ? 'ಕನ್ನಡ' : 'English'})
              </span>
            </div>
            <span className="text-xs text-[#244333]/60">
              Separates lab results from general guidance
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-3">
                <Sparkles className="w-8 h-8 text-[#246B45]" />
                <h3 className="font-display font-bold text-lg text-[#244333]">
                  {language === 'kn'
                    ? 'ನಿಮ್ಮ ಮಣ್ಣಿನ ವರದಿಯ ಬಗ್ಗೆ ಕೇಳಿ'
                    : 'Ask About Your Soil Health'}
                </h3>
                <p className="text-sm text-[#244333]/75">
                  {language === 'kn'
                    ? 'ಎಡಭಾಗದಲ್ಲಿ ನಿಮ್ಮ ಪ್ರಯೋಗಾಲಯದ ವರದಿಯನ್ನು ಆಯ್ಕೆ ಮಾಡಿ ಮತ್ತು pH, ಸಾರಜನಕ, ರಂಜಕ, ಪೊಟ್ಯಾಶ್ ಅಥವಾ ಬೆಳೆ ಸೂಕ್ತತೆಯ ಬಗ್ಗೆ ಪ್ರಶ್ನೆ ಕೇಳಿ.'
                    : 'Select a verified laboratory report on the left and ask about soil pH, NPK nutrients, organic carbon, or crop suitability.'}
                </p>
              </div>
            )}

            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#246B45] text-white'
                      : 'bg-[#FAF8EF] text-[#244333] border border-[#244333]/10'
                  }`}
                >
                  {msg.role === 'assistant' && msg.groundedReportCode && (
                    <div className="text-[11px] font-semibold text-[#246B45] mb-1.5">
                      Grounded in Verified Report {msg.groundedReportCode}
                    </div>
                  )}
                  {msg.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-[#FAF8EF] text-xs text-[#244333]/70">
                  Analyzing soil parameters...
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mx-6 mb-2 p-3 rounded-lg bg-red-50 text-xs text-red-700">{error}</div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(question);
            }}
            className="p-4 border-t border-[#244333]/10 flex gap-3"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === 'kn'
                  ? 'ನಿಮ್ಮ ಮಣ್ಣು ಅಥವಾ ವರದಿಯ ಬಗ್ಗೆ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ...'
                  : 'Ask about pH, NPK, organic carbon, or crop suitability...'
              }
              className="flex-1 px-4 py-2.5 rounded-xl border border-[#244333]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#246B45]"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              className="px-5 py-2.5 rounded-xl bg-[#246B45] text-white text-sm font-semibold hover:bg-[#1e5939] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
