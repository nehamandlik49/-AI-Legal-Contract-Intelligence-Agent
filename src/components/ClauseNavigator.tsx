import { useMemo, useState } from 'react';
import { MessageSquare, Search } from 'lucide-react';
import type {
  Clause,
  ClauseComment,
  CollaboratorPresence,
  JurisdictionCode,
} from '../types/contract.ts';
import { SEVERITY_META } from '../utils/severity.ts';

interface ClauseNavigatorProps {
  clauses: Clause[];
  comments: ClauseComment[];
  activeJurisdictions: JurisdictionCode[];
  selectedClauseId: string | null;
  presence: CollaboratorPresence[];
  selfClientId: string;
  onSelectClause: (clauseId: string) => void;
}

export function ClauseNavigator({
  clauses,
  comments,
  activeJurisdictions,
  selectedClauseId,
  presence,
  selfClientId,
  onSelectClause,
}: ClauseNavigatorProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'risk' | 'mitigated'>(
    'all'
  );
  const [jurisdictionFilter, setJurisdictionFilter] = useState<
    JurisdictionCode | 'ALL'
  >('ALL');
  const [query, setQuery] = useState('');

  const filteredClauses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clauses.filter((clause) => {
      if (statusFilter === 'risk') {
        if (
          clause.status === 'mitigated' ||
          clause.status === 'accepted' ||
          clause.severity === 'clear'
        ) {
          return false;
        }
      } else if (statusFilter === 'mitigated') {
        if (clause.status !== 'mitigated' && clause.status !== 'accepted') {
          return false;
        }
      }

      if (jurisdictionFilter !== 'ALL') {
        const hasFlag = clause.jurisdictions.some(
          (j) =>
            j.jurisdiction === jurisdictionFilter &&
            (j.status === 'non_compliant' || j.status === 'caution')
        );
        if (!hasFlag) return false;
      }

      if (q) {
        const hay = `${clause.sectionNumber} ${clause.title} ${clause.riskSummary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [clauses, statusFilter, jurisdictionFilter, query]);

  return (
    <aside className="w-full lg:w-[272px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#E2E8F0] bg-[#FAF9F6] flex flex-col lg:h-[calc(100vh-118px)]">
      <div className="p-4 border-b border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-tight text-[#0F172A]">
            Clauses &amp; Risk Index
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#64748B]">
            {filteredClauses.length}/{clauses.length}
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter clauses or statutes..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E3A8A]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
          {(
            [
              ['all', 'All'],
              ['risk', 'At Risk'],
              ['mitigated', 'Resolved'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`flex-1 py-1 px-2 text-xs font-medium rounded whitespace-nowrap shrink-0 transition-colors ${
                statusFilter === key
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => setJurisdictionFilter('ALL')}
            className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
              jurisdictionFilter === 'ALL'
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            All Regions
          </button>
          {activeJurisdictions.map((jur) => (
            <button
              key={jur}
              type="button"
              onClick={() => setJurisdictionFilter(jur)}
              className={`px-2 py-1 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 transition-colors ${
                jurisdictionFilter === jur
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
              }`}
            >
              {jur}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]/80">
        {filteredClauses.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B]">
            No clauses match the current filter.
          </div>
        ) : (
          filteredClauses.map((clause) => {
            const isSelected = clause.id === selectedClauseId;
            const sev = SEVERITY_META[clause.severity];
            const openComments = comments.filter(
              (c) => c.clauseId === clause.id && !c.resolved
            ).length;
            const remoteWatchers = presence.filter(
              (p) => p.clientId !== selfClientId && p.focusedClauseId === clause.id
            );

            return (
              <button
                key={clause.id}
                type="button"
                onClick={() => onSelectClause(clause.id)}
                className={`w-full text-left px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A] ${
                  isSelected
                    ? 'bg-white'
                    : 'bg-transparent hover:bg-white/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-mono tabular-nums font-medium text-[#475569]">
                    § {clause.sectionNumber}
                  </span>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap ${sev.textClass}`}
                  >
                    {clause.status === 'mitigated'
                      ? 'Mitigated'
                      : clause.status === 'accepted'
                        ? 'Accepted'
                        : sev.label}
                  </span>
                </div>

                <p
                  className={`text-[13px] leading-snug line-clamp-2 ${
                    isSelected
                      ? 'font-semibold text-[#0F172A]'
                      : 'font-medium text-[#1E293B]'
                  }`}
                >
                  {clause.title}
                </p>

                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span className="truncate">
                    {clause.jurisdictions
                      .filter((j) => j.status === 'non_compliant')
                      .map((j) => j.jurisdiction)
                      .join(' · ') || 'Aligned'}
                  </span>

                  <div className="flex items-center gap-2 shrink-0">
                    {openComments > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#475569]">
                        <MessageSquare className="w-3 h-3" />
                        {openComments}
                      </span>
                    )}
                    {remoteWatchers.length > 0 && (
                      <span className="text-[11px] font-medium text-[#1E3A8A]">
                        {remoteWatchers.map((w) => w.name.split(' ')[0]).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
