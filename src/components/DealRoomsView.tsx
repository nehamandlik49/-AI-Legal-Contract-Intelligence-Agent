import { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Plus, Trash2 } from 'lucide-react';
import type { DealRoom } from '../types/contract.ts';

interface DealListItem extends DealRoom {
  criticalCount: number;
  highCount: number;
  clauseCount: number;
}

interface DealRoomsViewProps {
  activeDealId: string;
  canDelete: boolean;
  canAnalyze: boolean;
  onSelectDeal: (dealId: string) => void;
  onDeleteDeal: (dealId: string) => Promise<void>;
  onOpenNewAnalysis: () => void;
}

export function DealRoomsView({
  activeDealId,
  canDelete,
  canAnalyze,
  onSelectDeal,
  onDeleteDeal,
  onOpenNewAnalysis,
}: DealRoomsViewProps) {
  const [deals, setDeals] = useState<DealListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDeals = () => {
    setLoading(true);
    fetch('/api/deals')
      .then((res) => res.json())
      .then((data: { deals?: DealListItem[] }) => {
        if (data.deals) {
          setDeals(data.deals);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDeals();
  }, [activeDealId]);

  const copyShareUrl = (dealId: string) => {
    const url = `${window.location.origin}/?deal=${encodeURIComponent(dealId)}`;
    void navigator.clipboard.writeText(url);
    setCopiedId(dealId);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleConfirmDelete = async (dealId: string) => {
    setDeletingId(dealId);
    try {
      await onDeleteDeal(dealId);
      setDeals((prev) => prev.filter((d) => d.id !== dealId));
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs text-[#64748B] mb-1">
            Cross-Border Transaction Directory
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Active Deal Rooms
          </h1>
        </div>

        {canAnalyze && (
          <button
            type="button"
            onClick={onOpenNewAnalysis}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] rounded-md whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Analyze New Contract
          </button>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-md divide-y divide-[#E2E8F0]">
          {[1, 2].map((n) => (
            <div key={n} className="p-6 animate-pulse space-y-2">
              <div className="h-4 w-1/3 bg-[#F1F5F9] rounded" />
              <div className="h-3 w-1/2 bg-[#F1F5F9] rounded" />
            </div>
          ))}
        </div>
      ) : deals.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-md p-10 text-center space-y-3">
          <p className="text-sm text-[#475569]">No active deal rooms found.</p>
          {canAnalyze && (
            <button
              type="button"
              onClick={onOpenNewAnalysis}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] rounded-md"
            >
              Analyze First Contract
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-md divide-y divide-[#E2E8F0]">
          {deals.map((deal) => {
            const isCurrent = deal.id === activeDealId;
            const isConfirming = confirmDeleteId === deal.id;
            return (
              <div
                key={deal.id}
                className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FAF9F6]/60 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-medium text-[#475569]">
                      {deal.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{deal.jurisdictions.join(' / ')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {deal.currentVersion}
                    </span>
                    {isCurrent && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#1E3A8A]">
                          Active Workspace
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="text-base font-semibold text-[#0F172A]">
                    {deal.title}
                  </h2>

                  <p className="text-xs text-[#475569]">
                    Counterparty: {deal.counterparty}
                  </p>

                  <div className="text-xs font-mono tabular-nums text-[#64748B] pt-1">
                    <span className="text-[#DC2626] font-semibold">
                      {deal.criticalCount} Critical
                    </span>
                    {' · '}
                    <span className="text-[#B91C1C]">
                      {deal.highCount} High
                    </span>
                    {' · '}
                    <span>{deal.clauseCount} Total Clauses</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canDelete && deals.length > 1 && (
                    isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === deal.id}
                          onClick={() => void handleConfirmDelete(deal.id)}
                          className="px-2.5 py-2 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-md whitespace-nowrap shrink-0"
                        >
                          {deletingId === deal.id ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-md bg-white whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(deal.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#64748B] hover:text-[#DC2626] border border-[#E2E8F0] rounded-md bg-white whitespace-nowrap shrink-0"
                        title="Delete deal room (Lead Counsel only)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => copyShareUrl(deal.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:text-[#0F172A] rounded-md whitespace-nowrap shrink-0"
                  >
                    {copiedId === deal.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        Link Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Share Link
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectDeal(deal.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-md whitespace-nowrap shrink-0"
                  >
                    Open Room
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
