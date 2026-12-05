import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  Clause,
  ClauseComment,
  CounselMessage,
  DealRoom,
  MitigationOption,
} from '../types/contract.ts';
import { JURISDICTION_STATUS_META, SEVERITY_META } from '../utils/severity.ts';
import { RedlineDiffText } from './RedlineDiffText.tsx';

interface InspectorPaneProps {
  deal: DealRoom;
  clause: Clause | null;
  comments: ClauseComment[];
  canEdit: boolean;
  onApplyMitigation: (clause: Clause, mitigation: MitigationOption) => void;
  onMarkStatus: (clause: Clause, status: Clause['status']) => void;
  onAddComment: (clauseId: string, body: string) => void;
  onToggleComment: (commentId: string, resolved: boolean) => void;
  onGenerateCustomMitigation: (
    clause: Clause,
    instruction: string
  ) => Promise<void>;
  onLoadDraftToEditor: (text: string) => void;
}

export function InspectorPane({
  deal,
  clause,
  comments,
  canEdit,
  onApplyMitigation,
  onMarkStatus,
  onAddComment,
  onToggleComment,
  onGenerateCustomMitigation,
  onLoadDraftToEditor,
}: InspectorPaneProps) {
  const [activeTab, setActiveTab] = useState<'risks' | 'thread' | 'counsel'>(
    'risks'
  );
  const [commentDraft, setCommentDraft] = useState('');
  const [customInstruction, setCustomInstruction] = useState('');
  const [isDraftingCustom, setIsDraftingCustom] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const [counselInput, setCounselInput] = useState('');
  const [counselMessages, setCounselMessages] = useState<CounselMessage[]>([]);
  const [isAskingCounsel, setIsAskingCounsel] = useState(false);
  const [counselError, setCounselError] = useState<string | null>(null);

  if (!clause) {
    return (
      <aside className="w-full lg:w-[410px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] bg-white p-6 flex items-center justify-center text-sm text-[#64748B]">
        Select a clause to inspect risk findings, jurisdictional rules, and team comments.
      </aside>
    );
  }

  const clauseComments = comments.filter((c) => c.clauseId === clause.id);
  const sev = SEVERITY_META[clause.severity];

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentDraft.trim();
    if (!trimmed) return;
    onAddComment(clause.id, trimmed);
    setCommentDraft('');
  };

  const handleCustomMitigation = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customInstruction.trim();
    if (!trimmed || isDraftingCustom) return;
    setIsDraftingCustom(true);
    setCustomError(null);
    try {
      await onGenerateCustomMitigation(clause, trimmed);
      setCustomInstruction('');
    } catch (err) {
      setCustomError(
        err instanceof Error ? err.message : 'Unable to draft custom redline.'
      );
    } finally {
      setIsDraftingCustom(false);
    }
  };

  const handleAskCounsel = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = counselInput.trim();
    if (!question || isAskingCounsel) return;

    const userMsg: CounselMessage = {
      id: `q-${Date.now()}`,
      role: 'user',
      content: question,
      createdAt: new Date().toISOString(),
    };
    setCounselMessages((prev) => [...prev, userMsg]);
    setCounselInput('');
    setIsAskingCounsel(true);
    setCounselError(null);

    try {
      const res = await fetch(`/api/deals/${encodeURIComponent(deal.id)}/counsel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clauseId: clause.id,
          question,
          history: [...counselMessages, userMsg],
        }),
      });
      const data = (await res.json()) as {
        answer?: string;
        suggestedClauseText?: string;
        citedStatutes?: string[];
        error?: string;
      };
      if (!res.ok || !data.answer) {
        throw new Error(data.error || 'Counsel request failed.');
      }

      const assistantMsg: CounselMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        suggestedClauseText: data.suggestedClauseText,
        citedStatutes: data.citedStatutes,
        createdAt: new Date().toISOString(),
      };
      setCounselMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setCounselError(
        err instanceof Error ? err.message : 'Unable to reach AI counsel.'
      );
    } finally {
      setIsAskingCounsel(false);
    }
  };

  return (
    <aside className="w-full lg:w-[410px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#E2E8F0] bg-white flex flex-col lg:h-[calc(100vh-118px)]">
      {/* Inspector Header & Tabs */}
      <div className="px-5 pt-4 pb-3 border-b border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
              Section {clause.sectionNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${sev.textClass}`}>
              {sev.label}
            </span>
          </div>

          {canEdit ? (
            <div className="flex items-center gap-1.5">
              {clause.status !== 'accepted' && (
                <button
                  type="button"
                  onClick={() => onMarkStatus(clause, 'accepted')}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#16A34A] border border-[#E2E8F0] rounded hover:bg-emerald-50 whitespace-nowrap shrink-0"
                >
                  Accept
                </button>
              )}
              {clause.status !== 'flagged' && (
                <button
                  type="button"
                  onClick={() => onMarkStatus(clause, 'flagged')}
                  className="px-2.5 py-1 text-[11px] font-medium text-[#DC2626] border border-[#E2E8F0] rounded hover:bg-red-50 whitespace-nowrap shrink-0"
                >
                  Escalate
                </button>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-[#64748B]">Read-Only Role</span>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('risks')}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'risks'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Risk &amp; Redlines
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('thread')}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'thread'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Team Thread ({clauseComments.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('counsel')}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
              activeTab === 'counsel'
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Counsel Q&amp;A
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'risks' && (
          <div className="space-y-6">
            <div>
              <div className="flex items-start gap-2 mb-2">
                {clause.severity === 'clear' || clause.status === 'mitigated' ? (
                  <ShieldCheck className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                )}
                <p className="text-sm font-semibold text-[#0F172A] leading-snug">
                  {clause.riskSummary}
                </p>
              </div>
              <p className="text-[13px] leading-relaxed text-[#475569]">
                {clause.detailedAnalysis}
              </p>
            </div>

            {/* Jurisdictional Breakdown */}
            <div className="pt-4 border-t border-[#E2E8F0]">
              <h4 className="text-xs font-semibold text-[#0F172A] mb-3">
                Jurisdictional Compliance (US · EU · UK · India)
              </h4>
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md">
                {clause.jurisdictions.map((jur) => {
                  const jMeta = JURISDICTION_STATUS_META[jur.status];
                  return (
                    <div key={jur.jurisdiction} className="p-3 bg-[#FAF9F6]/50">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-semibold text-[#0F172A]">
                          {jur.jurisdiction} ·{' '}
                          <span className="font-normal text-[#475569]">
                            {jur.statuteRef}
                          </span>
                        </span>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${jMeta.textClass}`}
                        >
                          {jMeta.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#334155] leading-relaxed">
                        {jur.finding}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-1">
                        Action: {jur.requiredAction}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Mitigation Options */}
            <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
              <h4 className="text-xs font-semibold text-[#0F172A]">
                Suggested Mitigation Language
              </h4>

              {clause.mitigations.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No mandatory rewrite required for this clause. You can still draft a custom variation below.
                </p>
              ) : (
                <div className="space-y-4">
                  {clause.mitigations.map((mit) => {
                    const isAlreadyApplied =
                      clause.currentText.trim() === mit.proposedText.trim();
                    return (
                      <div
                        key={mit.id}
                        className="border border-[#E2E8F0] rounded-md p-3.5 bg-[#FAF9F6]/40 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#0F172A]">
                              {mit.label}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {mit.posture}
                            </div>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              disabled={isAlreadyApplied}
                              onClick={() => onApplyMitigation(clause, mit)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                                isAlreadyApplied
                                  ? 'bg-emerald-50 text-[#16A34A] border border-emerald-200 cursor-default'
                                  : 'bg-[#1E3A8A] text-white hover:bg-[#172554]'
                              }`}
                            >
                              {isAlreadyApplied ? 'Applied' : 'Apply Redline'}
                            </button>
                          )}
                        </div>

                        <p className="text-xs text-[#475569] leading-relaxed">
                          {mit.rationale}
                        </p>

                        <div className="p-2.5 bg-white border border-[#E2E8F0] rounded text-xs font-legal-prose leading-relaxed text-[#0F172A]">
                          <RedlineDiffText
                            originalText={clause.currentText}
                            revisedText={mit.proposedText}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Custom AI Mitigation Generator */}
              {canEdit && (
                <form
                  onSubmit={handleCustomMitigation}
                  className="pt-3 border-t border-[#E2E8F0] space-y-2"
                >
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    Draft Custom AI Mitigation
                  </label>
                  <textarea
                    rows={2}
                    value={customInstruction}
                    onChange={(e) => setCustomInstruction(e.target.value)}
                    placeholder="e.g., Add a 24-month cap and explicit India DPDPA Sec. 8(5) breach notice within 48 hours..."
                    className="w-full p-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E3A8A]"
                  />
                  {customError && (
                    <p className="text-xs text-[#DC2626]">{customError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={isDraftingCustom || !customInstruction.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0 transition-colors"
                  >
                    {isDraftingCustom ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#1E3A8A]" />
                    )}
                    {isDraftingCustom ? 'Drafting Redline...' : 'Generate Alternative'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {activeTab === 'thread' && (
          <div className="flex flex-col h-full justify-between space-y-4">
            <div className="space-y-3">
              {clauseComments.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <MessageSquare className="w-6 h-6 text-[#64748B] mx-auto" />
                  <p className="text-xs text-[#64748B]">
                    No team notes on Section {clause.sectionNumber} yet. Start a live review thread below.
                  </p>
                </div>
              ) : (
                clauseComments.map((comment) => (
                  <div
                    key={comment.id}
                    className={`p-3.5 rounded-md border ${
                      comment.resolved
                        ? 'border-[#E2E8F0] bg-[#FAF9F6] opacity-75'
                        : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="text-xs">
                        <span className="font-semibold text-[#0F172A]">
                          {comment.authorName}
                        </span>
                        <span className="text-[#64748B]">
                          {' '}
                          · {comment.authorRole}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleComment(comment.id, !comment.resolved)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] hover:text-[#16A34A] whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {comment.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#334155]">
                      {comment.body}
                    </p>
                    <div className="mt-1.5 text-[11px] font-mono tabular-nums text-[#64748B]">
                      {new Date(comment.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {comment.resolved ? ' · Resolved' : ''}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitComment}
              className="pt-3 border-t border-[#E2E8F0] space-y-2"
            >
              <textarea
                rows={3}
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={`Add live review note on § ${clause.sectionNumber}...`}
                className="w-full p-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E3A8A]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!commentDraft.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Post Comment
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'counsel' && (
          <div className="flex flex-col h-full justify-between space-y-4">
            <div className="space-y-3">
              {counselMessages.length === 0 ? (
                <div className="p-4 border border-[#E2E8F0] rounded-md bg-[#FAF9F6] space-y-2.5">
                  <p className="text-xs font-semibold text-[#0F172A]">
                    Ask LexVanguard Counsel
                  </p>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    Query cross-border enforceability across US, EU, UK, and India law for Section {clause.sectionNumber}, or request compromise language.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {[
                      `How does Section ${clause.sectionNumber} hold up under India DPDPA 2023 and EU GDPR?`,
                      'Draft a balanced fallback clause that preserves our liability cap.',
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setCounselInput(prompt)}
                        className="block w-full text-left px-2.5 py-2 text-xs text-[#1E3A8A] bg-white border border-[#E2E8F0] rounded hover:bg-[#F1F5F9]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                counselMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3.5 rounded-md border ${
                      msg.role === 'user'
                        ? 'border-[#E2E8F0] bg-[#F1F5F9]/60'
                        : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-[#64748B] mb-1">
                      {msg.role === 'user' ? 'You' : 'LexVanguard Counsel'}
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F172A] whitespace-pre-wrap">
                      {msg.content}
                    </p>

                    {msg.citedStatutes && msg.citedStatutes.length > 0 && (
                      <div className="mt-2 text-[11px] text-[#475569]">
                        Statutes: {msg.citedStatutes.join(' · ')}
                      </div>
                    )}

                    {msg.suggestedClauseText && (
                      <div className="mt-3 p-2.5 bg-[#FAF9F6] border border-[#E2E8F0] rounded space-y-2">
                        <div className="text-xs font-legal-prose leading-relaxed text-[#0F172A]">
                          {msg.suggestedClauseText}
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              onLoadDraftToEditor(msg.suggestedClauseText!)
                            }
                            className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] rounded whitespace-nowrap shrink-0"
                          >
                            Load into Clause Editor
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}

              {isAskingCounsel && (
                <div className="p-3 text-xs text-[#64748B] flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E3A8A]" />
                  Analyzing multi-jurisdictional statutes...
                </div>
              )}
              {counselError && (
                <p className="text-xs text-[#DC2626]">{counselError}</p>
              )}
            </div>

            <form
              onSubmit={handleAskCounsel}
              className="pt-3 border-t border-[#E2E8F0] space-y-2"
            >
              <textarea
                rows={2}
                value={counselInput}
                onChange={(e) => setCounselInput(e.target.value)}
                placeholder={`Ask about § ${clause.sectionNumber} across US, EU, UK, or India...`}
                className="w-full p-2.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E3A8A]"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAskingCounsel || !counselInput.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-50 rounded-md whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Ask Counsel
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
