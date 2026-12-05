import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Share2,
  UserCheck,
  Users,
} from 'lucide-react';
import { ClauseNavigator } from './components/ClauseNavigator.tsx';
import { ContractCanvas } from './components/ContractCanvas.tsx';
import { DealRoomsView } from './components/DealRoomsView.tsx';
import { ExportModal } from './components/ExportModal.tsx';
import { IdentityModal } from './components/IdentityModal.tsx';
import { InspectorPane } from './components/InspectorPane.tsx';
import { JurisdictionMatrixView } from './components/JurisdictionMatrixView.tsx';
import { NewAnalysisModal } from './components/NewAnalysisModal.tsx';
import { VersionHistoryView } from './components/VersionHistoryView.tsx';
import {
  type ReviewerIdentity,
  useDealRoomSocket,
} from './hooks/useDealRoomSocket.ts';
import {
  type Clause,
  type CounselRoleId,
  type DealRoomFull,
  type MitigationOption,
  ROLE_DEFINITIONS,
} from './types/contract.ts';

type WorkspaceView = 'review' | 'matrix' | 'versions' | 'rooms';

const DEFAULT_DEAL_ID = 'deal-atlas-saas-2026';

function getInitialDealId(): string {
  const params = new URLSearchParams(window.location.search);
  return params.get('deal') || DEFAULT_DEAL_ID;
}

function loadStoredIdentity(): ReviewerIdentity {
  const palette = ['#1E3A8A', '#0F766E', '#7C2D12', '#4338CA'];
  const saved = window.sessionStorage.getItem('lexvanguard_identity');
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as Partial<ReviewerIdentity>;
      const roleId: CounselRoleId =
        parsed.roleId && parsed.roleId in ROLE_DEFINITIONS
          ? parsed.roleId
          : 'lead_counsel';
      return {
        clientId:
          parsed.clientId || `rev-${Math.random().toString(36).slice(2, 10)}`,
        name: parsed.name || 'Elena Vance',
        roleId,
        role: ROLE_DEFINITIONS[roleId].label,
        color: parsed.color || palette[0],
      };
    } catch {
      // fall through
    }
  }
  const fresh: ReviewerIdentity = {
    clientId: `rev-${Math.random().toString(36).slice(2, 10)}`,
    name: 'Elena Vance',
    roleId: 'lead_counsel',
    role: ROLE_DEFINITIONS.lead_counsel.label,
    color: palette[Math.floor(Math.random() * palette.length)],
  };
  window.sessionStorage.setItem('lexvanguard_identity', JSON.stringify(fresh));
  return fresh;
}

export default function App() {
  const [dealId, setDealId] = useState<string>(getInitialDealId);
  const [activeView, setActiveView] = useState<WorkspaceView>('review');
  const [identity, setIdentity] = useState<ReviewerIdentity>(loadStoredIdentity);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [selectedClauseId, setSelectedClauseId] = useState<string | null>(null);
  const [draftOverrideText, setDraftOverrideText] = useState<string | null>(
    null
  );

  const [showNewModal, setShowNewModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showIdentityModal, setShowIdentityModal] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: identity.clientId,
        name: identity.name,
        roleId: identity.roleId,
      }),
    })
      .then((res) => res.json())
      .then((data: { token?: string }) => {
        if (active && data.token) {
          setSessionToken(data.token);
        }
      })
      .catch(() => {
        // Keep sessionToken null if offline
      });
    return () => {
      active = false;
    };
  }, [identity.clientId, identity.name, identity.roleId]);

  const permissions = ROLE_DEFINITIONS[identity.roleId].permissions;

  const {
    dealData,
    presence,
    connected,
    loading,
    error,
    sendClauseUpdate,
    sendFocusClause,
    sendComment,
    toggleComment,
    refreshDeal,
  } = useDealRoomSocket(
    dealId,
    identity,
    selectedClauseId,
    sessionToken,
    notify
  );

  useEffect(() => {
    if (dealData && dealData.clauses.length > 0) {
      const stillExists = dealData.clauses.some(
        (c) => c.id === selectedClauseId
      );
      if (!stillExists) {
        setSelectedClauseId(dealData.clauses[0].id);
      }
    }
  }, [dealData, selectedClauseId]);

  const handleSelectClause = useCallback(
    (clauseId: string) => {
      setSelectedClauseId(clauseId);
      sendFocusClause(clauseId);
    },
    [sendFocusClause]
  );

  const switchDealRoom = useCallback((nextDealId: string) => {
    setDealId(nextDealId);
    setSelectedClauseId(null);
    setActiveView('review');
    const url = new URL(window.location.href);
    url.searchParams.set('deal', nextDealId);
    window.history.replaceState({}, '', url.toString());
  }, []);

  const selectedClause = useMemo(() => {
    if (!dealData) return null;
    return (
      dealData.clauses.find((c) => c.id === selectedClauseId) ??
      dealData.clauses[0] ??
      null
    );
  }, [dealData, selectedClauseId]);

  const riskMetrics = useMemo(() => {
    if (!dealData) {
      return { critical: 0, high: 0, medium: 0, mitigated: 0 };
    }
    let critical = 0;
    let high = 0;
    let medium = 0;
    let mitigated = 0;
    for (const c of dealData.clauses) {
      if (c.status === 'mitigated' || c.status === 'accepted') {
        mitigated += 1;
      } else if (c.severity === 'critical') {
        critical += 1;
      } else if (c.severity === 'high') {
        high += 1;
      } else if (c.severity === 'medium') {
        medium += 1;
      }
    }
    return { critical, high, medium, mitigated };
  }, [dealData]);

  const handleApplyMitigation = (
    clause: Clause,
    mitigation: MitigationOption
  ) => {
    if (!permissions.canEditClauses) return;
    sendClauseUpdate({
      clauseId: clause.id,
      newText: mitigation.proposedText,
      newSeverity: 'low',
      newStatus: 'mitigated',
      appliedMitigationLabel: mitigation.label,
      summary: `Applied "${mitigation.label}" mitigation to Section ${clause.sectionNumber}`,
    });
    notify(`Mitigation applied to Section ${clause.sectionNumber}`);
  };

  const handleSaveClauseEdit = (clause: Clause, nextText: string) => {
    if (!permissions.canEditClauses) return;
    sendClauseUpdate({
      clauseId: clause.id,
      newText: nextText,
      newStatus: 'mitigated',
      appliedMitigationLabel: 'Counsel Manual Redline',
      summary: `Edited Section ${clause.sectionNumber} (${clause.title})`,
    });
    notify(`Saved new version for Section ${clause.sectionNumber}`);
  };

  const handleRevertClauseToBaseline = (clause: Clause) => {
    if (!permissions.canEditClauses) return;
    sendClauseUpdate({
      clauseId: clause.id,
      newText: clause.originalText,
      newStatus: 'pending',
      appliedMitigationLabel: null,
      summary: `Reverted Section ${clause.sectionNumber} to baseline text`,
    });
    notify(`Reverted Section ${clause.sectionNumber} to baseline`);
  };

  const handleMarkStatus = (clause: Clause, status: Clause['status']) => {
    if (!permissions.canEditClauses) return;
    sendClauseUpdate({
      clauseId: clause.id,
      newStatus: status,
      summary: `Marked Section ${clause.sectionNumber} as ${status}`,
    });
    notify(`Section ${clause.sectionNumber} marked ${status}`);
  };

  const handleGenerateCustomMitigation = async (
    clause: Clause,
    instruction: string
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch(
      `/api/deals/${encodeURIComponent(dealId)}/clauses/${encodeURIComponent(clause.id)}/custom-mitigation`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          instruction,
          applyImmediately: true,
        }),
      }
    );
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to draft custom mitigation.');
    }
    notify(`Applied custom AI redline to Section ${clause.sectionNumber}`);
  };

  const handleRestoreVersion = async (versionId: string) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch(
      `/api/deals/${encodeURIComponent(dealId)}/versions/${encodeURIComponent(versionId)}/restore`,
      {
        method: 'POST',
        headers,
      }
    );
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Unable to restore version snapshot.');
      return;
    }
    await refreshDeal();
    setActiveView('review');
    notify('Restored historical contract version');
  };

  const handleDeleteDeal = async (targetDealId: string) => {
    const headers: Record<string, string> = {};
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    const res = await fetch(
      `/api/deals/${encodeURIComponent(targetDealId)}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      notify(data.error || 'Unable to delete deal room.');
      return;
    }
    if (targetDealId === dealId) {
      switchDealRoom(DEFAULT_DEAL_ID);
    }
    notify('Deal room removed');
  };

  const handleCopyShareLink = () => {
    const url = `${window.location.origin}/?deal=${encodeURIComponent(dealId)}`;
    void navigator.clipboard.writeText(url);
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2000);
    notify('Deal room link copied for team collaboration');
  };

  const handleUpdateIdentity = (name: string, roleId: CounselRoleId) => {
    const updated: ReviewerIdentity = {
      ...identity,
      name,
      roleId,
      role: ROLE_DEFINITIONS[roleId].label,
    };
    setIdentity(updated);
    window.sessionStorage.setItem(
      'lexvanguard_identity',
      JSON.stringify(updated)
    );
    notify(`Session updated: ${name} (${updated.role})`);
  };

  const handleCreatedDeal = (created: DealRoomFull) => {
    setShowNewModal(false);
    switchDealRoom(created.deal.id);
    notify(`Analyzed "${created.deal.title}"`);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#0F172A] flex flex-col">
      {/* Top Bar Contract: 3 Zones Separated by gap-8 */}
      <header className="bg-white border-b border-[#E2E8F0] px-6 h-14 flex items-center justify-between gap-8 shrink-0">
        <a
          href={`/?deal=${encodeURIComponent(dealId)}`}
          onClick={(e) => {
            e.preventDefault();
            setActiveView('review');
          }}
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          LexVanguard
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {(
            [
              ['review', 'Contract Review'],
              ['matrix', 'Jurisdiction Matrix'],
              ['versions', 'Version History'],
              ['rooms', 'Deal Rooms'],
            ] as const
          ).map(([viewKey, label]) => {
            const active = activeView === viewKey;
            return (
              <button
                key={viewKey}
                type="button"
                onClick={() => setActiveView(viewKey)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'text-[#0F172A] border-[#1E3A8A]'
                    : 'text-[#475569] border-transparent hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            disabled={!permissions.canAnalyzeContract}
            onClick={() => setShowNewModal(true)}
            title={
              permissions.canAnalyzeContract
                ? 'Upload or paste a contract for AI analysis'
                : 'Read-Only Observer role cannot create analyses'
            }
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-45 rounded-md whitespace-nowrap shrink-0 transition-colors"
          >
            New Analysis
          </button>
        </div>
      </header>

      {/* Mobile Nav Fallback */}
      <div className="md:hidden bg-white border-b border-[#E2E8F0] px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
        {(
          [
            ['review', 'Contract Review'],
            ['matrix', 'Jurisdiction Matrix'],
            ['versions', 'Version History'],
            ['rooms', 'Deal Rooms'],
          ] as const
        ).map(([viewKey, label]) => (
          <button
            key={viewKey}
            type="button"
            onClick={() => setActiveView(viewKey)}
            className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
              activeView === viewKey
                ? 'text-[#0F172A] border-[#1E3A8A]'
                : 'text-[#475569] border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Workspace Context & Collaboration Toolbar */}
      {dealData && (
        <div className="bg-[#FAF9F6] border-b border-[#E2E8F0] px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] min-w-0">
            <span className="font-semibold text-[#0F172A] truncate max-w-[320px]">
              {dealData.deal.title}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums font-medium text-[#1E3A8A]">
              {dealData.deal.currentVersion}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              <span className="text-[#DC2626] font-medium">
                {riskMetrics.critical} Critical
              </span>
              {' · '}
              <span className="text-[#B91C1C]">{riskMetrics.high} High</span>
              {' · '}
              <span className="text-[#D97706]">
                {riskMetrics.medium} Caution
              </span>
              {' · '}
              <span className="text-[#16A34A]">
                {riskMetrics.mitigated} Resolved
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowIdentityModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#334155] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-md whitespace-nowrap shrink-0"
              title="Switch counsel display name or RBAC role"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#1E3A8A]" />
              <span>
                {identity.name} · {identity.role}
              </span>
            </button>

            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#475569] bg-white border border-[#E2E8F0] rounded-md whitespace-nowrap shrink-0"
              title={
                presence.map((p) => `${p.name} (${p.role})`).join('\n') ||
                'Connecting to deal room'
              }
            >
              <Users className="w-3.5 h-3.5 text-[#475569]" />
              <span className="font-mono tabular-nums">
                {presence.length || 1} Live
              </span>
              <span className="text-[#64748B]">
                {connected ? '· Synced' : '· Reconnecting'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md whitespace-nowrap shrink-0"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  Copied
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  Share Room
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowExportModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:bg-[#F1F5F9] rounded-md whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Redline
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {loading && !dealData ? (
        <div className="flex-1 flex items-center justify-center p-12 text-sm text-[#475569] gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin text-[#1E3A8A]" />
          Loading cross-border deal room...
        </div>
      ) : error && !dealData ? (
        <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-3">
          <p className="text-sm font-medium text-[#DC2626]">{error}</p>
          <button
            type="button"
            onClick={() => switchDealRoom(DEFAULT_DEAL_ID)}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] rounded-md"
          >
            Return to Default Deal Room
          </button>
        </div>
      ) : dealData ? (
        <>
          {activeView === 'review' && (
            <div className="flex-1 flex flex-col lg:flex-row min-h-0">
              <ClauseNavigator
                clauses={dealData.clauses}
                comments={dealData.comments}
                activeJurisdictions={dealData.deal.jurisdictions}
                selectedClauseId={selectedClause?.id ?? null}
                presence={presence}
                selfClientId={identity.clientId}
                onSelectClause={handleSelectClause}
              />

              <ContractCanvas
                deal={dealData.deal}
                clauses={dealData.clauses}
                selectedClauseId={selectedClause?.id ?? null}
                presence={presence}
                selfClientId={identity.clientId}
                canEdit={permissions.canEditClauses}
                draftOverrideText={draftOverrideText}
                onClearDraftOverride={() => setDraftOverrideText(null)}
                onSelectClause={handleSelectClause}
                onSaveClauseEdit={handleSaveClauseEdit}
                onRevertClauseToBaseline={handleRevertClauseToBaseline}
              />

              <InspectorPane
                deal={dealData.deal}
                clause={selectedClause}
                comments={dealData.comments}
                canEdit={permissions.canEditClauses}
                onApplyMitigation={handleApplyMitigation}
                onMarkStatus={handleMarkStatus}
                onAddComment={sendComment}
                onToggleComment={toggleComment}
                onGenerateCustomMitigation={handleGenerateCustomMitigation}
                onLoadDraftToEditor={(text) => setDraftOverrideText(text)}
              />
            </div>
          )}

          {activeView === 'matrix' && (
            <JurisdictionMatrixView
              deal={dealData.deal}
              clauses={dealData.clauses}
              onInspectClause={(clauseId) => {
                handleSelectClause(clauseId);
                setActiveView('review');
              }}
            />
          )}

          {activeView === 'versions' && (
            <VersionHistoryView
              deal={dealData.deal}
              versions={dealData.versions}
              canRestore={permissions.canRestoreVersion}
              onRestoreVersion={handleRestoreVersion}
            />
          )}

          {activeView === 'rooms' && (
            <DealRoomsView
              activeDealId={dealData.deal.id}
              canDelete={permissions.canDeleteDeal}
              canAnalyze={permissions.canAnalyzeContract}
              onSelectDeal={switchDealRoom}
              onDeleteDeal={handleDeleteDeal}
              onOpenNewAnalysis={() => setShowNewModal(true)}
            />
          )}
        </>
      ) : null}

      {/* Modals */}
      {showNewModal && (
        <NewAnalysisModal
          sessionToken={sessionToken}
          onClose={() => setShowNewModal(false)}
          onCreated={handleCreatedDeal}
        />
      )}

      {showExportModal && dealData && (
        <ExportModal
          deal={dealData.deal}
          clauses={dealData.clauses}
          comments={dealData.comments}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {showIdentityModal && (
        <IdentityModal
          identity={identity}
          onSave={handleUpdateIdentity}
          onClose={() => setShowIdentityModal(false)}
        />
      )}

      {/* Non-blocking Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-[#0F172A] text-white text-xs font-medium rounded-md shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
