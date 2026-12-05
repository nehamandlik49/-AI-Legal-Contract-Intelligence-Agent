import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { Clause, ClauseComment, DealRoom } from '../types/contract.ts';
import {
  buildCleanAgreementText,
  buildRedlineMarkdownReport,
  buildRedlineWordHtml,
  triggerFileDownload,
} from '../utils/redline.ts';

interface ExportModalProps {
  deal: DealRoom;
  clauses: Clause[];
  comments: ClauseComment[];
  onClose: () => void;
}

export function ExportModal({
  deal,
  clauses,
  comments,
  onClose,
}: ExportModalProps) {
  const [copied, setCopied] = useState(false);

  const safeSlug = deal.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const handleDownloadWordRedline = () => {
    const html = buildRedlineWordHtml(deal, clauses, comments);
    triggerFileDownload(
      `${safeSlug}-${deal.currentVersion}-redline.doc`,
      html,
      'application/msword'
    );
  };

  const handleDownloadMarkdownRedline = () => {
    const md = buildRedlineMarkdownReport(deal, clauses, comments);
    triggerFileDownload(
      `${safeSlug}-${deal.currentVersion}-redline-report.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const handleDownloadCleanTxt = () => {
    const txt = buildCleanAgreementText(deal, clauses);
    triggerFileDownload(
      `${safeSlug}-${deal.currentVersion}-clean.txt`,
      txt,
      'text/plain;charset=utf-8'
    );
  };

  const handleCopyClean = () => {
    const txt = buildCleanAgreementText(deal, clauses);
    void navigator.clipboard.writeText(txt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4">
      <div className="w-full max-w-[520px] bg-white border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Export Redlines &amp; Final Agreement
            </h2>
            <p className="text-xs text-[#64748B]">
              Version {deal.currentVersion} · {clauses.length} clauses
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          <button
            type="button"
            onClick={handleDownloadWordRedline}
            className="w-full text-left p-4 border border-[#E2E8F0] rounded-md hover:bg-[#FAF9F6] flex items-center justify-between gap-4 transition-colors"
          >
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                Redlined Deal Report (.doc Word-Ready)
              </div>
              <div className="text-xs text-[#475569] mt-0.5">
                Includes strike-through deletions, underlined insertions, US/EU/UK/India risk tables, and team notes.
              </div>
            </div>
            <Download className="w-4 h-4 text-[#1E3A8A] shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdownRedline}
            className="w-full text-left p-4 border border-[#E2E8F0] rounded-md hover:bg-[#FAF9F6] flex items-center justify-between gap-4 transition-colors"
          >
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                Redlined Audit Brief (.md Markdown)
              </div>
              <div className="text-xs text-[#475569] mt-0.5">
                Portable diff report with inline strike-throughs and jurisdictional statute citations.
              </div>
            </div>
            <Download className="w-4 h-4 text-[#1E3A8A] shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleDownloadCleanTxt}
            className="w-full text-left p-4 border border-[#E2E8F0] rounded-md hover:bg-[#FAF9F6] flex items-center justify-between gap-4 transition-colors"
          >
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                Clean Executed-Ready Text (.txt)
              </div>
              <div className="text-xs text-[#475569] mt-0.5">
                Clean contract prose incorporating all accepted mitigations and manual clause edits.
              </div>
            </div>
            <Download className="w-4 h-4 text-[#1E3A8A] shrink-0" />
          </button>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between">
            <button
              type="button"
              onClick={handleCopyClean}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-md whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  Copied Clean Agreement
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Clean Text
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
