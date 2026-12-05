import type { JurisdictionAssessment, RiskSeverity } from '../types/contract.ts';

export const SEVERITY_META: Record<
  RiskSeverity,
  { label: string; textClass: string; surfaceClass: string }
> = {
  critical: {
    label: 'Critical Risk',
    textClass: 'text-[#DC2626]',
    surfaceClass: 'bg-red-50/70 border-red-200',
  },
  high: {
    label: 'High Risk',
    textClass: 'text-[#B91C1C]',
    surfaceClass: 'bg-red-50/40 border-red-200/80',
  },
  medium: {
    label: 'Caution',
    textClass: 'text-[#D97706]',
    surfaceClass: 'bg-amber-50/60 border-amber-200',
  },
  low: {
    label: 'Low Risk',
    textClass: 'text-[#0F766E]',
    surfaceClass: 'bg-teal-50/50 border-teal-200',
  },
  clear: {
    label: 'Clear',
    textClass: 'text-[#16A34A]',
    surfaceClass: 'bg-emerald-50/50 border-emerald-200',
  },
};

export const JURISDICTION_STATUS_META: Record<
  JurisdictionAssessment['status'],
  { label: string; textClass: string }
> = {
  compliant: { label: 'Compliant', textClass: 'text-[#16A34A]' },
  caution: { label: 'Caution', textClass: 'text-[#D97706]' },
  non_compliant: { label: 'Non-Compliant', textClass: 'text-[#DC2626]' },
  not_applicable: { label: 'N/A', textClass: 'text-[#64748B]' },
};
