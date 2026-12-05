import { useEffect, useMemo, useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import type { DealRoom, VersionSnapshot } from '../types/contract.ts';
import { RedlineDiffText } from './RedlineDiffText.tsx';

interface VersionHistoryViewProps {
  deal: DealRoom;
  versions: VersionSnapshot[];
  canRestore: boolean;
  onRestoreVersion: (versionId: string) => Promise<void>;
}

export function VersionHistoryView({
  deal,
  versions,
  canRestore,
  onRestoreVersion,
}: VersionHistoryViewProps) {
  const ordered = useMemo(() => [...versions].reverse(), [versions]);

  const [baseVersionId, setBaseVersionId] = useState<string>(
    versions[0]?.id ?? ''
  );
  const [targetVersionId, setTargetVersionId] = useState<string>(
    versions[versions.length - 1]?.id ?? ''
  );
  const [restoringId, setRestoringId] = useState<string | null>(null);

  useEffect(() => {
    if (versions.length > 0) {
      if (!versions.some((v) => v.id === baseVersionId)) {
        setBaseVersionId(versions[0].id);
      }
      setTargetVersionId(versions[versions.length - 1].id);
    }
  }, [versions, baseVersionId]);

  const baseVersion = versions.find((v) => v.id === baseVersionId) ?? versions[0];
  const targetVersion =
    versions.find((v) => v.id === targetVersionId) ??
    versions[versions.length - 1];

  const diffClauses = useMemo(() => {
    if (!baseVersion || !targetVersion) return [];
    return targetVersion.clausesSnapshot.map((targetClause) => {
      const baseClause = baseVersion.clausesSnapshot.find(
        (c) => c.id === targetClause.id
      );
      const changed =
        !baseClause ||
        baseClause.currentText.trim() !== targetClause.currentText.trim();
      return {
        targetClause,
        baseClause,
        changed,
      };
    });
  }, [baseVersion, targetVersion]);

  const changedCount = diffClauses.filter((d) => d.changed).length;

  const handleRestore = async (versionId: string) => {
    setRestoringId(versionId);
    try {
      await onRestoreVersion(versionId);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs text-[#64748B] mb-1">
            Automated Audit Trail · {deal.title}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Version History &amp; Redline Comparison
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="base-ver" className="text-[#475569] font-medium">
              Baseline:
            </label>
            <select
              id="base-ver"
              value={baseVersion?.id ?? ''}
              onChange={(e) => setBaseVersionId(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-md font-mono tabular-nums text-[#0F172A]"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.versionNumber} ({v.authorName})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="target-ver" className="text-[#475569] font-medium">
              Compare To:
            </label>
            <select
              id="target-ver"
              value={targetVersion?.id ?? ''}
              onChange={(e) => setTargetVersionId(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded-md font-mono tabular-nums text-[#0F172A]"
            >
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.versionNumber} ({v.authorName})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Timeline List */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-md divide-y divide-[#E2E8F0]">
          <div className="px-4 py-3 bg-[#FAF9F6] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#1E3A8A]" />
              Immutable Snapshots
            </span>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {versions.length} versions
            </span>
          </div>

          {ordered.map((ver, idx) => {
            const isLatest = idx === 0;
            const isSelectedTarget = ver.id === targetVersion?.id;
            return (
              <div
                key={ver.id}
                onClick={() => setTargetVersionId(ver.id)}
                className={`p-4 cursor-pointer transition-colors ${
                  isSelectedTarget ? 'bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#1E3A8A]">
                      {ver.versionNumber}
                    </span>
                    {isLatest && (
                      <span className="text-[11px] font-medium text-[#16A34A]">
                        Current
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                    {new Date(ver.createdAt).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                <p className="text-xs text-[#0F172A] leading-relaxed mb-2">
                  {ver.summary}
                </p>

                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>
                    {ver.authorName} · {ver.authorRole}
                  </span>
                  {!isLatest && canRestore && (
                    <button
                      type="button"
                      disabled={restoringId === ver.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleRestore(ver.id);
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {restoringId === ver.id ? 'Restoring...' : 'Restore'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Comparison Diff Canvas */}
        <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-md">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 bg-[#FAF9F6]">
            <div className="text-xs text-[#0F172A]">
              Comparing{' '}
              <span className="font-mono tabular-nums font-semibold">
                {baseVersion?.versionNumber}
              </span>{' '}
              against{' '}
              <span className="font-mono tabular-nums font-semibold text-[#1E3A8A]">
                {targetVersion?.versionNumber}
              </span>
            </div>
            <div className="text-xs font-mono tabular-nums text-[#475569]">
              {changedCount} {changedCount === 1 ? 'clause' : 'clauses'} modified
            </div>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {diffClauses.map(({ targetClause, baseClause, changed }) => (
              <div key={targetClause.id} className="p-6 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#0F172A]">
                    <span className="font-mono tabular-nums text-xs text-[#475569] mr-2">
                      § {targetClause.sectionNumber}
                    </span>
                    {targetClause.title}
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      changed ? 'text-[#1E3A8A]' : 'text-[#64748B]'
                    }`}
                  >
                    {changed ? 'Modified' : 'Unchanged'}
                  </span>
                </div>

                <div className="font-legal-prose text-[15px] leading-relaxed text-[#0F172A]">
                  <RedlineDiffText
                    originalText={baseClause?.currentText ?? ''}
                    revisedText={targetClause.currentText}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
