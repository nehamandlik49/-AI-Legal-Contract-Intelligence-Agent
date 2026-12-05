import { useMemo, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type {
  Clause,
  DealRoom,
  JurisdictionCode,
} from '../types/contract.ts';
import { JURISDICTION_STATUS_META } from '../utils/severity.ts';

interface JurisdictionMatrixViewProps {
  deal: DealRoom;
  clauses: Clause[];
  onInspectClause: (clauseId: string) => void;
}

export function JurisdictionMatrixView({
  deal,
  clauses,
  onInspectClause,
}: JurisdictionMatrixViewProps) {
  const [selectedJur, setSelectedJur] = useState<JurisdictionCode | 'ALL'>(
    'ALL'
  );
  const [onlyGaps, setOnlyGaps] = useState(false);

  const summaryCounts = useMemo(() => {
    return deal.jurisdictions.map((jur) => {
      let nonCompliant = 0;
      let caution = 0;
      let compliant = 0;
      for (const c of clauses) {
        const match = c.jurisdictions.find((j) => j.jurisdiction === jur);
        if (!match) continue;
        if (match.status === 'non_compliant') nonCompliant += 1;
        else if (match.status === 'caution') caution += 1;
        else if (match.status === 'compliant') compliant += 1;
      }
      return { jur, nonCompliant, caution, compliant };
    });
  }, [deal.jurisdictions, clauses]);

  const rows = useMemo(() => {
    const out: Array<{
      clause: Clause;
      jur: Clause['jurisdictions'][number];
    }> = [];
    for (const clause of clauses) {
      for (const jur of clause.jurisdictions) {
        if (selectedJur !== 'ALL' && jur.jurisdiction !== selectedJur) continue;
        if (
          onlyGaps &&
          jur.status !== 'non_compliant' &&
          jur.status !== 'caution'
        ) {
          continue;
        }
        out.push({ clause, jur });
      }
    }
    return out;
  }, [clauses, selectedJur, onlyGaps]);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E2E8F0]">
        <div>
          <p className="text-xs text-[#64748B] mb-1">
            Multi-Jurisdictional Regulatory Audit · {deal.title}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Cross-Border Compliance Matrix
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            <button
              type="button"
              onClick={() => setSelectedJur('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                selectedJur === 'ALL'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              All Regions
            </button>
            {deal.jurisdictions.map((jur) => (
              <button
                key={jur}
                type="button"
                onClick={() => setSelectedJur(jur)}
                className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                  selectedJur === jur
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {jur}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setOnlyGaps((v) => !v)}
            className={`px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors ${
              onlyGaps
                ? 'bg-[#0F172A] text-white border-[#0F172A]'
                : 'bg-white text-[#475569] border-[#E2E8F0] hover:text-[#0F172A]'
            }`}
          >
            {onlyGaps ? 'Showing Gaps Only' : 'Show Gaps Only'}
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCounts.map((item) => (
          <div
            key={item.jur}
            className="bg-white border border-[#E2E8F0] rounded-md p-4 flex items-center justify-between"
          >
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {item.jur}
              </div>
              <div className="text-xs text-[#64748B] mt-0.5">
                {item.jur === 'US' && 'Delaware / CCPA'}
                {item.jur === 'EU' && 'GDPR / EU AI Act / SCCs'}
                {item.jur === 'UK' && 'English Law / UK GDPR'}
                {item.jur === 'India' && 'DPDPA 2023 / ICA / FEMA'}
              </div>
            </div>
            <div className="text-right font-mono tabular-nums text-xs space-y-0.5">
              <div className="text-[#DC2626] font-semibold">
                {item.nonCompliant} Non-Compliant
              </div>
              <div className="text-[#D97706]">{item.caution} Caution</div>
              <div className="text-[#16A34A]">{item.compliant} Compliant</div>
            </div>
          </div>
        ))}
      </div>

      {/* Structured Compliance Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#FAF9F6] text-xs font-semibold text-[#475569]">
                <th className="py-3 px-4 w-24">Clause</th>
                <th className="py-3 px-4 w-24">Region</th>
                <th className="py-3 px-4 w-32">Status</th>
                <th className="py-3 px-4 w-56">Statute / Regime</th>
                <th className="py-3 px-4">Compliance Finding &amp; Required Action</th>
                <th className="py-3 px-4 w-28 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-[#64748B]"
                  >
                    No compliance items match the selected filter.
                  </td>
                </tr>
              ) : (
                rows.map(({ clause, jur }) => {
                  const meta = JURISDICTION_STATUS_META[jur.status];
                  return (
                    <tr
                      key={`${clause.id}-${jur.jurisdiction}`}
                      className="hover:bg-[#FAF9F6]/70 transition-colors"
                    >
                      <td className="py-3 px-4 align-top font-mono tabular-nums font-medium text-[#0F172A]">
                        § {clause.sectionNumber}
                      </td>
                      <td className="py-3 px-4 align-top font-semibold text-[#0F172A]">
                        {jur.jurisdiction}
                      </td>
                      <td
                        className={`py-3 px-4 align-top font-semibold whitespace-nowrap ${meta.textClass}`}
                      >
                        {meta.label}
                      </td>
                      <td className="py-3 px-4 align-top text-[#334155] font-medium">
                        {jur.statuteRef}
                      </td>
                      <td className="py-3 px-4 align-top space-y-1">
                        <p className="text-[#0F172A] leading-relaxed">
                          {jur.finding}
                        </p>
                        <p className="text-[#64748B]">
                          Action: {jur.requiredAction}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onInspectClause(clause.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                        >
                          Inspect
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
