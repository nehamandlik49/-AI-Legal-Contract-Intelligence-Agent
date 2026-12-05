import { useEffect, useState } from 'react';
import { Check, Edit3, Eye, GitCompare, RotateCcw } from 'lucide-react';
import type {
  Clause,
  CollaboratorPresence,
  DealRoom,
} from '../types/contract.ts';
import { SEVERITY_META } from '../utils/severity.ts';
import { RedlineDiffText } from './RedlineDiffText.tsx';

interface ContractCanvasProps {
  deal: DealRoom;
  clauses: Clause[];
  selectedClauseId: string | null;
  presence: CollaboratorPresence[];
  selfClientId: string;
  canEdit: boolean;
  draftOverrideText?: string | null;
  onClearDraftOverride?: () => void;
  onSelectClause: (clauseId: string) => void;
  onSaveClauseEdit: (clause: Clause, nextText: string) => void;
  onRevertClauseToBaseline: (clause: Clause) => void;
}

export function ContractCanvas({
  deal,
  clauses,
  selectedClauseId,
  presence,
  selfClientId,
  canEdit,
  draftOverrideText,
  onClearDraftOverride,
  onSelectClause,
  onSaveClauseEdit,
  onRevertClauseToBaseline,
}: ContractCanvasProps) {
  const [viewMode, setViewMode] = useState<'clean' | 'redline'>('redline');
  const [editingClauseId, setEditingClauseId] = useState<string | null>(null);
  const [editorBuffer, setEditorBuffer] = useState('');

  useEffect(() => {
    if (draftOverrideText && selectedClauseId) {
      setEditingClauseId(selectedClauseId);
      setEditorBuffer(draftOverrideText);
      onClearDraftOverride?.();
    }
  }, [draftOverrideText, selectedClauseId, onClearDraftOverride]);

  const beginEdit = (clause: Clause) => {
    onSelectClause(clause.id);
    setEditingClauseId(clause.id);
    setEditorBuffer(clause.currentText);
  };

  const commitEdit = (clause: Clause) => {
    const trimmed = editorBuffer.trim();
    if (!trimmed) return;
    if (trimmed !== clause.currentText.trim()) {
      onSaveClauseEdit(clause, trimmed);
    }
    setEditingClauseId(null);
  };

  return (
    <main className="flex-1 min-w-0 bg-[#FAF9F6] lg:h-[calc(100vh-118px)] overflow-y-auto">
      <div className="max-w-[800px] mx-auto px-6 py-7">
        {/* Document Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="text-xs text-[#475569] flex items-center gap-2 flex-wrap">
            <span className="font-medium text-[#0F172A]">{deal.category}</span>
            <span aria-hidden="true">·</span>
            <span>{deal.counterparty}</span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('redline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'redline'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              Redline Diff
            </button>
            <button
              type="button"
              onClick={() => setViewMode('clean')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'clean'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Clean Agreement
            </button>
          </div>
        </div>

        {/* Paper Sheet */}
        <article className="bg-white border border-[#E2E8F0] rounded-lg px-8 py-9">
          <header className="pb-6 mb-7 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
              <span>Executive Risk Brief</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {deal.currentVersion}
              </span>
              <span aria-hidden="true">·</span>
              <span>{deal.jurisdictions.join(' / ')}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] text-balance mb-3">
              {deal.title}
            </h1>
            <p className="text-sm leading-relaxed text-[#334155]">
              {deal.executiveSummary}
            </p>
          </header>

          <div className="space-y-6">
            {clauses.map((clause) => {
              const isSelected = clause.id === selectedClauseId;
              const isEditing = editingClauseId === clause.id;
              const hasChanges =
                clause.originalText.trim() !== clause.currentText.trim();
              const sev = SEVERITY_META[clause.severity];
              const viewers = presence.filter(
                (p) =>
                  p.clientId !== selfClientId && p.focusedClauseId === clause.id
              );

              return (
                <section
                  key={clause.id}
                  id={`clause-${clause.id}`}
                  onClick={() => {
                    if (!isEditing) onSelectClause(clause.id);
                  }}
                  className={`p-5 rounded-md border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#1E3A8A]/50 bg-[#FAF9F6]/60'
                      : 'border-transparent hover:border-[#E2E8F0] hover:bg-[#FAF9F6]/30'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3 mb-2.5">
                    <div className="flex items-baseline gap-2.5 min-w-0">
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#1E3A8A] shrink-0">
                        § {clause.sectionNumber}
                      </span>
                      <h3 className="text-[15px] font-semibold text-[#0F172A]">
                        {clause.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0">
                      {viewers.length > 0 && (
                        <span className="text-[11px] font-medium text-[#1E3A8A]">
                          Reviewing: {viewers.map((v) => v.name).join(', ')}
                        </span>
                      )}
                      <span className={`font-semibold ${sev.textClass}`}>
                        {clause.status === 'mitigated'
                          ? 'Mitigated'
                          : clause.status === 'accepted'
                            ? 'Accepted'
                            : sev.label}
                      </span>
                      {!isEditing && canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            beginEdit(clause);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing ? (
                    <div
                      className="space-y-3 mt-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <textarea
                        value={editorBuffer}
                        onChange={(e) => setEditorBuffer(e.target.value)}
                        rows={5}
                        className="w-full p-3.5 text-[15px] font-legal-prose leading-relaxed bg-white border border-[#1E3A8A] rounded-md text-[#0F172A] focus:outline-none"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs text-[#64748B]">
                          Saving automatically records a new version snapshot.
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingClauseId(null)}
                            className="px-3 py-1.5 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-md bg-white hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdit(clause)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md whitespace-nowrap shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Save Redline
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="font-legal-prose text-[16px] leading-[1.7] text-[#0F172A] max-w-[70ch]">
                      {viewMode === 'redline' && hasChanges ? (
                        <RedlineDiffText
                          originalText={clause.originalText}
                          revisedText={clause.currentText}
                        />
                      ) : (
                        <span>{clause.currentText}</span>
                      )}
                    </div>
                  )}

                  {hasChanges && !isEditing && (
                    <div className="mt-3 pt-2.5 border-t border-[#E2E8F0]/80 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span>
                        {clause.appliedMitigationLabel
                          ? `Applied: ${clause.appliedMitigationLabel}`
                          : 'Modified from baseline'}
                        {clause.updatedBy ? ` · Edited by ${clause.updatedBy}` : ''}
                      </span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRevertClauseToBaseline(clause);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#DC2626] whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Revert to Baseline
                        </button>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </article>
      </div>
    </main>
  );
}
