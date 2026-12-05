import { useState } from 'react';
import { FileUp, Loader2, X } from 'lucide-react';
import type {
  DealCategory,
  DealRoomFull,
  JurisdictionCode,
  NegotiationPosture,
} from '../types/contract.ts';

interface NewAnalysisModalProps {
  sessionToken: string | null;
  onClose: () => void;
  onCreated: (created: DealRoomFull) => void;
}

const SAMPLE_CONTRACT = `1.1 SaaS Subscription & Global Affiliate Access. Vendor grants Customer and its Affiliates in the United States, European Union, United Kingdom, and India a license to use the Cloud Risk Platform for internal business operations.

2.3 Customer Data & AI Improvement Rights. Customer hereby grants Vendor a worldwide, perpetual, irrevocable license to retain, analyze, and use Customer Data and transactional prompts to train and commercialize Vendor's predictive AI models.

3.1 Sub-Processors & International Transfers. Vendor may transfer Personal Data globally to any third-party cloud sub-processor without advance notice to Customer and without executing regional data transfer addenda.

4.2 Liability Cap & Indemnities. Vendor's total aggregate liability under this Agreement for all claims, including data breaches, confidentiality breaches, and IP infringement, shall be capped at one (1) month of Subscription Fees. Customer shall indemnify Vendor without limit for any regulatory fines arising from Customer's data inputs.

5.4 Post-Termination Restriction & Governing Law. For 18 months following termination, Customer shall not develop or procure competing analytics tools in India or worldwide. This Agreement is governed exclusively by Delaware law and courts.`;

const ALL_JURISDICTIONS: JurisdictionCode[] = ['US', 'EU', 'UK', 'India'];

export function NewAnalysisModal({
  sessionToken,
  onClose,
  onCreated,
}: NewAnalysisModalProps) {
  const [title, setTitle] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [category, setCategory] = useState<DealCategory>('Enterprise SaaS');
  const [posture, setPosture] = useState<NegotiationPosture>('buyer_protective');
  const [jurisdictions, setJurisdictions] = useState<JurisdictionCode[]>([
    'US',
    'EU',
    'UK',
    'India',
  ]);
  const [rawText, setRawText] = useState('');
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [extractingFile, setExtractingFile] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleJurisdiction = (jur: JurisdictionCode) => {
    setJurisdictions((prev) =>
      prev.includes(jur)
        ? prev.length > 1
          ? prev.filter((j) => j !== jur)
          : prev
        : [...prev, jur]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingFile(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/extract-file', {
        method: 'POST',
        body: form,
      });
      const data = (await res.json()) as {
        filename?: string;
        text?: string;
        error?: string;
      };
      if (!res.ok || !data.text) {
        throw new Error(data.error || 'Unable to read contract file.');
      }
      setRawText(data.text);
      setUploadedName(data.filename ?? file.name);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Document extraction failed.'
      );
    } finally {
      setExtractingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (analyzing) return;
    setError(null);

    if (!title.trim() || rawText.trim().length < 40) {
      setError(
        'Enter a deal title and paste or upload at least 40 characters of contract text.'
      );
      return;
    }

    setAnalyzing(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (sessionToken) {
        headers.Authorization = `Bearer ${sessionToken}`;
      }
      const res = await fetch('/api/deals/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: title.trim(),
          counterparty: counterparty.trim() || 'Counterparty Counsel',
          category,
          posture,
          jurisdictions,
          rawText: rawText.trim(),
        }),
      });
      const data = (await res.json()) as DealRoomFull & { error?: string };
      if (!res.ok || !data.deal) {
        throw new Error(data.error || 'AI contract analysis failed.');
      }
      onCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-[720px] bg-white border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              New Contract Intelligence Analysis
            </h2>
            <p className="text-xs text-[#64748B]">
              Upload a PDF, DOCX, TXT, or Markdown contract or paste clauses directly for multi-jurisdictional review.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Deal / Agreement Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Horizon FinTech SaaS MSA & DPA"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Counterparty Entity
              </label>
              <input
                type="text"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder="e.g., Horizon Cloud Pvt. Ltd. (Bengaluru / Delaware)"
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Agreement Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DealCategory)}
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A]"
              >
                <option value="Enterprise SaaS">Enterprise SaaS</option>
                <option value="Cross-Border M&A">Cross-Border M&amp;A</option>
                <option value="Data Processing Addendum">
                  Data Processing Addendum
                </option>
                <option value="Commercial & IP">Commercial &amp; IP</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                Negotiation Posture
              </label>
              <select
                value={posture}
                onChange={(e) =>
                  setPosture(e.target.value as NegotiationPosture)
                }
                className="w-full px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A]"
              >
                <option value="buyer_protective">
                  Buyer / Customer Protective
                </option>
                <option value="balanced">Balanced Commercial</option>
                <option value="seller_protective">
                  Seller / Vendor Protective
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Target Compliance Jurisdictions
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ALL_JURISDICTIONS.map((jur) => {
                const active = jurisdictions.includes(jur);
                return (
                  <button
                    key={jur}
                    type="button"
                    onClick={() => toggleJurisdiction(jur)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                        : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
                    }`}
                  >
                    {jur === 'India'
                      ? 'India (DPDPA / ICA / FEMA)'
                      : jur === 'EU'
                        ? 'EU (GDPR / AI Act)'
                        : jur === 'UK'
                          ? 'UK (English Law / UK GDPR)'
                          : 'US (Delaware / CCPA)'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0F172A]">
                Contract Document Text
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTitle('Vertex Global SaaS & India DPA Review');
                    setCounterparty('Vertex AI Systems Inc. & India Subsidiary');
                    setRawText(SAMPLE_CONTRACT);
                  }}
                  className="text-xs font-medium text-[#1E3A8A] hover:underline"
                >
                  Load Sample Contract
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-md cursor-pointer whitespace-nowrap shrink-0">
                  <FileUp className="w-3.5 h-3.5" />
                  {extractingFile ? 'Extracting...' : 'Upload PDF / DOCX / TXT'}
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {uploadedName && (
              <p className="text-xs text-[#16A34A]">
                Extracted text from {uploadedName}
              </p>
            )}

            <textarea
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste full agreement clauses or upload a PDF/DOCX/TXT document above..."
              className="w-full p-3 text-xs font-legal-prose leading-relaxed bg-[#FAF9F6] border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          {error && <p className="text-xs text-[#DC2626]">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={analyzing || extractingFile}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0"
            >
              {analyzing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {analyzing ? 'Analyzing Clauses with AI...' : 'Run Risk Analysis'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
