export type JurisdictionCode = 'US' | 'EU' | 'UK' | 'India';

export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low' | 'clear';

export type ClauseStatus = 'pending' | 'mitigated' | 'accepted' | 'flagged';

export type NegotiationPosture =
  | 'buyer_protective'
  | 'balanced'
  | 'seller_protective';

export type DealCategory =
  | 'Enterprise SaaS'
  | 'Cross-Border M&A'
  | 'Data Processing Addendum'
  | 'Commercial & IP';

export type CounselRoleId =
  | 'lead_counsel'
  | 'privacy_counsel'
  | 'commercial_counsel'
  | 'observer';

export interface RolePermissions {
  canEditClauses: boolean;
  canRestoreVersion: boolean;
  canAnalyzeContract: boolean;
  canDeleteDeal: boolean;
  canComment: boolean;
}

export const ROLE_DEFINITIONS: Record<
  CounselRoleId,
  { label: string; permissions: RolePermissions }
> = {
  lead_counsel: {
    label: 'Lead Cross-Border Counsel',
    permissions: {
      canEditClauses: true,
      canRestoreVersion: true,
      canAnalyzeContract: true,
      canDeleteDeal: true,
      canComment: true,
    },
  },
  privacy_counsel: {
    label: 'Privacy & Compliance Counsel',
    permissions: {
      canEditClauses: true,
      canRestoreVersion: false,
      canAnalyzeContract: true,
      canDeleteDeal: false,
      canComment: true,
    },
  },
  commercial_counsel: {
    label: 'Commercial Counsel',
    permissions: {
      canEditClauses: true,
      canRestoreVersion: false,
      canAnalyzeContract: true,
      canDeleteDeal: false,
      canComment: true,
    },
  },
  observer: {
    label: 'Read-Only Observer',
    permissions: {
      canEditClauses: false,
      canRestoreVersion: false,
      canAnalyzeContract: false,
      canDeleteDeal: false,
      canComment: true,
    },
  },
};

export interface JurisdictionAssessment {
  jurisdiction: JurisdictionCode;
  status: 'compliant' | 'caution' | 'non_compliant' | 'not_applicable';
  statuteRef: string;
  finding: string;
  requiredAction: string;
}

export interface MitigationOption {
  id: string;
  label: string;
  posture: 'Protective Counsel' | 'Balanced Fallback';
  rationale: string;
  proposedText: string;
}

export interface Clause {
  id: string;
  dealId: string;
  orderIndex: number;
  sectionNumber: string;
  title: string;
  originalText: string;
  currentText: string;
  severity: RiskSeverity;
  status: ClauseStatus;
  riskSummary: string;
  detailedAnalysis: string;
  jurisdictions: JurisdictionAssessment[];
  mitigations: MitigationOption[];
  appliedMitigationLabel?: string | null;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface ClauseComment {
  id: string;
  dealId: string;
  clauseId: string;
  authorName: string;
  authorRole: string;
  authorColor: string;
  body: string;
  resolved: boolean;
  createdAt: string;
}

export interface VersionClauseSnapshot {
  id: string;
  sectionNumber: string;
  title: string;
  currentText: string;
  severity: RiskSeverity;
  status: ClauseStatus;
}

export interface VersionSnapshot {
  id: string;
  dealId: string;
  versionNumber: string;
  authorName: string;
  authorRole: string;
  summary: string;
  changedClauseIds: string[];
  clausesSnapshot: VersionClauseSnapshot[];
  createdAt: string;
}

export interface DealRoom {
  id: string;
  title: string;
  counterparty: string;
  category: DealCategory;
  jurisdictions: JurisdictionCode[];
  posture: NegotiationPosture;
  executiveSummary: string;
  currentVersion: string;
  createdAt: string;
  updatedAt: string;
}

export interface DealRoomFull {
  deal: DealRoom;
  clauses: Clause[];
  comments: ClauseComment[];
  versions: VersionSnapshot[];
}

export interface CollaboratorPresence {
  clientId: string;
  name: string;
  role: string;
  roleId?: CounselRoleId;
  color: string;
  focusedClauseId: string | null;
  lastActiveAt: string;
}

export interface CounselMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedClauseText?: string;
  citedStatutes?: string[];
  createdAt: string;
}
