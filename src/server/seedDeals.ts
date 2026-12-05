import type {
  Clause,
  ClauseComment,
  DealRoom,
  VersionSnapshot,
} from '../types/contract.ts';

export interface SeededDealBundle {
  deal: DealRoom;
  clauses: Clause[];
  comments: ClauseComment[];
  versions: VersionSnapshot[];
}

const NOW = '2026-12-05T09:15:00.000Z';
const EARLIER = '2026-12-05T08:40:00.000Z';

export const SEEDED_DEALS: SeededDealBundle[] = [
  {
    deal: {
      id: 'deal-atlas-saas-2026',
      title: 'Atlas Cloud Enterprise MSA & Cross-Border DPA',
      counterparty: 'Vanguard FinTech Holdings Ltd. & Meridian India Pvt. Ltd.',
      category: 'Enterprise SaaS',
      jurisdictions: ['US', 'EU', 'UK', 'India'],
      posture: 'buyer_protective',
      executiveSummary:
        'Cross-border enterprise software and data processing agreement covering US (Delaware/CCPA), EU (GDPR/EU AI Act), UK (UK GDPR), and India (DPDPA 2023/Indian Contract Act) operations. Four high-exposure provisions require immediate redlining before execution: uncapped IP & data breach indemnity, non-compliant sub-processor transfer language lacking EU SCCs/UK Addendum and India DPDPA Sec. 16 safeguards, unilateral AI training rights over Customer Data, and an unenforceable post-termination non-compete under Indian Contract Act Section 27.',
      currentVersion: 'v1.1',
      createdAt: EARLIER,
      updatedAt: NOW,
    },
    clauses: [
      {
        id: 'cl-atlas-1',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 1,
        sectionNumber: '1.1',
        title: 'Scope of Enterprise License & Affiliate Deployment',
        originalText:
          'Provider grants Customer and its named global Affiliates in the United States, the European Union, the United Kingdom, and India a non-exclusive, non-transferable right to access and use the Platform during the Subscription Term strictly for Customer’s internal business operations, subject to written seat allocations.',
        currentText:
          'Provider grants Customer and its named global Affiliates in the United States, the European Union, the United Kingdom, and India a non-exclusive, non-transferable right to access and use the Platform during the Subscription Term strictly for Customer’s internal business operations, subject to written seat allocations.',
        severity: 'clear',
        status: 'accepted',
        riskSummary: 'Standard enterprise grant across named regional affiliates.',
        detailedAnalysis:
          'Grant language appropriately extends usage rights to US, EU, UK, and Indian corporate affiliates without triggering inadvertent sub-licensing prohibitions. Ensure named affiliate schedule includes entity registration numbers for India GST invoicing.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'compliant',
            statuteRef: 'Delaware Commercial Law',
            finding: 'Clear scope and non-transferability covenant.',
            requiredAction: 'No change required.',
          },
          {
            jurisdiction: 'EU',
            status: 'compliant',
            statuteRef: 'EU Software Directive',
            finding: 'Permits affiliate internal operational access.',
            requiredAction: 'No change required.',
          },
          {
            jurisdiction: 'UK',
            status: 'compliant',
            statuteRef: 'English Contract Law',
            finding: 'Affiliate third-party enforcement aligns if schedule is attached.',
            requiredAction: 'Verify Contracts (Rights of Third Parties) Act carve-out.',
          },
          {
            jurisdiction: 'India',
            status: 'caution',
            statuteRef: 'IGST Act / Cross-Border SaaS Supply',
            finding: 'Direct billing to Indian subsidiary may require GST tax invoice alignment.',
            requiredAction: 'Attach Indian Affiliate billing annex.',
          },
        ],
        mitigations: [],
        updatedBy: 'Elena Vance',
        updatedAt: EARLIER,
      },
      {
        id: 'cl-atlas-2',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 2,
        sectionNumber: '4.3',
        title: 'Customer Data Usage & Foundation Model Training Rights',
        originalText:
          'Customer grants Provider a perpetual, irrevocable, worldwide, royalty-free license to process, aggregate, and utilize all Customer Data, prompts, and telemetry inputs to train, fine-tune, and commercialize Provider’s machine learning models and derivative services.',
        currentText:
          'Customer grants Provider a perpetual, irrevocable, worldwide, royalty-free license to process, aggregate, and utilize all Customer Data, prompts, and telemetry inputs to train, fine-tune, and commercialize Provider’s machine learning models and derivative services.',
        severity: 'critical',
        status: 'pending',
        riskSummary:
          'Perpetual AI training license strips trade secrets and violates GDPR/DPDPA purpose limitation.',
        detailedAnalysis:
          'Granting an irrevocable license to train commercial foundation models on raw Customer Data creates severe regulatory and IP exposure. Under EU GDPR Art. 5 & 6, UK GDPR, CCPA/CPRA, and India DPDPA 2023 Section 4 & 6, repurposing personal data for third-party model training without explicit opt-in consent and purpose specification is unlawful. Under the EU AI Act, training on sensitive financial or enterprise data triggers heightened governance obligations.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'non_compliant',
            statuteRef: 'CCPA / CPRA §1798.100 & Trade Secrets',
            finding: 'Broad commercial license risks constituting a "sale" or unauthorized sharing of personal data.',
            requiredAction: 'Restrict processing strictly to service delivery; prohibit model training.',
          },
          {
            jurisdiction: 'EU',
            status: 'non_compliant',
            statuteRef: 'GDPR Art. 5(1)(b), Art. 6 & EU AI Act',
            finding: 'Violates purpose limitation and processor-only instructions under Art. 28.',
            requiredAction: 'Prohibit secondary AI model training on Customer Data.',
          },
          {
            jurisdiction: 'UK',
            status: 'non_compliant',
            statuteRef: 'UK GDPR Art. 5 & ICO AI Guidance',
            finding: 'Lacks lawful basis for secondary commercial training.',
            requiredAction: 'Bind Provider strictly as Data Processor.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'India DPDPA 2023 §4, §6 & §8(5)',
            finding: 'Data Fiduciary/Processor cannot repurpose personal data beyond specified consented purpose.',
            requiredAction: 'Restrict processing solely to documented Customer instructions.',
          },
        ],
        mitigations: [
          {
            id: 'mit-atlas-2-prot',
            label: 'Zero-Training Strict Processor Mandate',
            posture: 'Protective Counsel',
            rationale:
              'Completely prohibits AI model training on Customer Data, outputs, or prompts across all jurisdictions and preserves Customer exclusive IP ownership.',
            proposedText:
              'Customer retains all right, title, and interest in and to Customer Data, inputs, and outputs. Provider shall process Customer Data solely as a Data Processor on Customer’s documented instructions to deliver the Platform, and shall under no circumstances use Customer Data, prompts, or outputs to train, fine-tune, or improve any machine learning or artificial intelligence models for itself or third parties.',
          },
          {
            id: 'mit-atlas-2-bal',
            label: 'De-Identified Telemetry Carve-Out',
            posture: 'Balanced Fallback',
            rationale:
              'Bars foundation model training on Customer Data while allowing strictly anonymized system reliability telemetry.',
            proposedText:
              'Customer retains exclusive ownership of all Customer Data and outputs. Provider shall not use Customer Data or prompts to train or fine-tune any AI models. Provider may collect strictly de-identified, aggregated operational performance metrics solely to maintain Platform security and uptime, provided such metrics cannot re-identify Customer or any Data Principal.',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
      {
        id: 'cl-atlas-3',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 3,
        sectionNumber: '7.2',
        title: 'Cross-Border Data Transfers & Sub-Processor Governance',
        originalText:
          'Provider may transfer and store Customer Personal Data in any jurisdiction where Provider or its third-party sub-processors maintain facilities, and may appoint replacement sub-processors upon posting an updated webpage list without prior notice.',
        currentText:
          'Provider may transfer Customer Personal Data outside the originating jurisdiction solely pursuant to executed EU Standard Contractual Clauses (Module Two), the UK International Data Transfer Addendum, and India DPDPA 2023 Section 16 safeguards. Provider shall provide thirty (30) days prior written notice of any new sub-processor, and Customer may reasonably object on data protection grounds.',
        severity: 'low',
        status: 'mitigated',
        riskSummary:
          'Mitigated in v1.1: Added EU SCCs, UK IDTA, India DPDPA §16 cross-border rules, and 30-day objection window.',
        detailedAnalysis:
          'Original clause lacked lawful transfer mechanisms for EEA, UK, and India cross-border flows and allowed silent sub-processor substitution. The v1.1 redline incorporates EU Module 2 SCCs, the UK ICO Addendum, and India DPDPA Section 16 negative-list compliance alongside a mandatory 30-day advance notice and objection right.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'compliant',
            statuteRef: 'US State Privacy Processor Terms',
            finding: 'Sub-processor flow-down obligations satisfied.',
            requiredAction: 'Maintain current sub-processor register.',
          },
          {
            jurisdiction: 'EU',
            status: 'compliant',
            statuteRef: 'GDPR Art. 28(2), Art. 44–46 (SCCs)',
            finding: 'Module Two SCCs and prior objection right establish valid Chapter V transfer.',
            requiredAction: 'Attach completed Annex I–III.',
          },
          {
            jurisdiction: 'UK',
            status: 'compliant',
            statuteRef: 'UK GDPR Art. 46 & UK IDTA',
            finding: 'UK Addendum incorporated properly.',
            requiredAction: 'No further change needed.',
          },
          {
            jurisdiction: 'India',
            status: 'compliant',
            statuteRef: 'India DPDPA 2023 §16 & §8(2)',
            finding: 'Subjects transfers to Central Government restricted-territory notifications.',
            requiredAction: 'Monitor MeitY restricted country notifications.',
          },
        ],
        mitigations: [
          {
            id: 'mit-atlas-3-prot',
            label: 'Add Mandatory Termination Right on Sub-Processor Objection',
            posture: 'Protective Counsel',
            rationale:
              'Adds pro-rata fee refund and termination right if Provider refuses to accommodate a good-faith sub-processor objection.',
            proposedText:
              'Provider may transfer Customer Personal Data outside the originating jurisdiction solely pursuant to executed EU Standard Contractual Clauses (Module Two), the UK International Data Transfer Addendum, and India DPDPA 2023 Section 16 safeguards. Provider shall provide thirty (30) days prior written notice of any new sub-processor; if Customer reasonably objects on data protection grounds and Provider cannot offer a commercially reasonable workaround within fifteen (15) days, Customer may terminate the affected Services for a pro-rata refund of prepaid fees.',
          },
        ],
        appliedMitigationLabel: 'Cross-Border Transfer Safeguards (v1.1)',
        updatedBy: 'Arjun Mehta',
        updatedAt: NOW,
      },
      {
        id: 'cl-atlas-4',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 4,
        sectionNumber: '9.1',
        title: 'Limitation of Liability & Asymmetric Indemnification',
        originalText:
          'Provider’s aggregate liability arising out of or related to this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim, including for data breaches and IP infringement. Customer shall indemnify Provider without limitation for any regulatory fines or third-party claims arising from Customer’s use of the Platform.',
        currentText:
          'Provider’s aggregate liability arising out of or related to this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim, including for data breaches and IP infringement. Customer shall indemnify Provider without limitation for any regulatory fines or third-party claims arising from Customer’s use of the Platform.',
        severity: 'critical',
        status: 'pending',
        riskSummary:
          '3-month liability cap undermines GDPR/DPDPA fine recovery while Customer carries uncapped indemnity.',
        detailedAnalysis:
          'Capping Provider liability at 3 months of fees—even for data breaches and third-party IP infringement—leaves Customer exposed to catastrophic regulatory penalties (up to €20M / 4% global turnover under EU/UK GDPR and ₹250 Crore under India DPDPA 2023) while imposing an uncapped reverse indemnity on Customer. Under the Unfair Contract Terms Act 1977 (UK) and Indian Contract Act Section 73–74, asymmetric exclusions for willful misconduct or statutory breach face enforceability risks.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'non_compliant',
            statuteRef: 'Delaware Commercial Risk Allocation',
            finding: 'Severe commercial imbalance; IP indemnity and breach super-cap missing.',
            requiredAction: 'Raise general cap to 12 months fees and add 3x super-cap.',
          },
          {
            jurisdiction: 'EU',
            status: 'non_compliant',
            statuteRef: 'GDPR Art. 82 & Art. 83 Liability',
            finding: '3-month cap blocks meaningful allocation for Provider data security failures.',
            requiredAction: 'Carve out data breach & confidentiality into a 3x super-cap.',
          },
          {
            jurisdiction: 'UK',
            status: 'non_compliant',
            statuteRef: 'UCTA 1977 §2 & UK GDPR Art. 82',
            finding: 'Broad exclusions must explicitly carve out fraud, death, and personal injury.',
            requiredAction: 'Add mandatory UCTA statutory carve-outs and raise cap.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'Indian Contract Act §73–74 & DPDPA Penalty',
            finding: 'Uncapped indemnity vs. 3-month Provider cap exposes Indian subsidiary to ₹250 Cr DPDPA risk.',
            requiredAction: 'Make indemnities mutual and align super-cap.',
          },
        ],
        mitigations: [
          {
            id: 'mit-atlas-4-prot',
            label: 'Mutual 12-Month Cap + 3x Data/IP Super-Cap',
            posture: 'Protective Counsel',
            rationale:
              'Establishes a mutual 12-month general cap, a 3x fees super-cap for data breaches and confidentiality, and uncapped Provider IP infringement indemnity with UCTA carve-outs.',
            proposedText:
              'Except for (a) a party’s indemnification obligations for third-party intellectual property infringement, (b) fraud, willful misconduct, or liability that cannot be limited under applicable law (including death or personal injury caused by negligence under UK UCTA 1977), each party’s general aggregate liability shall not exceed twelve (12) months of Fees paid or payable hereunder; provided that Provider’s liability for breach of Data Protection or Confidentiality obligations shall be subject to an enhanced super-cap equal to three times (3x) the twelve-month Fees.',
          },
          {
            id: 'mit-atlas-4-bal',
            label: '2x Enhanced Super-Cap & Mutual Indemnity',
            posture: 'Balanced Fallback',
            rationale:
              'Balances commercial close velocity with a 12-month general cap and 2x super-cap covering data security and IP claims.',
            proposedText:
              'Subject to mandatory statutory carve-outs under applicable US, EU, UK, and Indian law, each party’s aggregate liability shall not exceed twelve (12) months of Fees, except that liability arising from third-party IP indemnification, confidentiality breaches, or unauthorized disclosure of Personal Data shall be capped at two times (2x) the annual Fees.',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
      {
        id: 'cl-atlas-5',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 5,
        sectionNumber: '11.4',
        title: 'Post-Termination Non-Solicit & Competitive Restriction',
        originalText:
          'For a period of twenty-four (24) months following expiration or termination of this Agreement, Customer and its Affiliates shall not engage, build, or procure any competing automated treasury or contract analytics software anywhere in the world.',
        currentText:
          'For a period of twenty-four (24) months following expiration or termination of this Agreement, Customer and its Affiliates shall not engage, build, or procure any competing automated treasury or contract analytics software anywhere in the world.',
        severity: 'high',
        status: 'pending',
        riskSummary:
          'Post-termination restraint of trade is void under Indian Contract Act §27 and violates EU/UK competition law.',
        detailedAnalysis:
          'A sweeping 24-month worldwide restriction prohibiting Customer from procuring competing software after termination is void ab initio under Section 27 of the Indian Contract Act, 1872, constitutes an unlawful vertical restraint under EU TFEU Art. 101 and UK Competition Act 1998, and risks antitrust scrutiny in the US.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'non_compliant',
            statuteRef: 'Sherman Act / FTC Restraint Scrutiny',
            finding: 'Overbroad worldwide post-termination market exclusion is unenforceable.',
            requiredAction: 'Delete competitive ban; rely solely on IP & confidentiality.',
          },
          {
            jurisdiction: 'EU',
            status: 'non_compliant',
            statuteRef: 'TFEU Art. 101 & Vertical Block Exemption',
            finding: '24-month post-term non-compete exceeds competition thresholds.',
            requiredAction: 'Remove restriction immediately.',
          },
          {
            jurisdiction: 'UK',
            status: 'non_compliant',
            statuteRef: 'UK Competition Act 1998 (Chapter I)',
            finding: 'Unjustified post-termination restraint of trade.',
            requiredAction: 'Replace with standard IP non-infringement clause.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'Indian Contract Act 1872 §27',
            finding: 'Every agreement restraining lawful trade/business post-term is strictly void under §27.',
            requiredAction: 'Delete post-termination competitive restriction; retain confidentiality only.',
          },
        ],
        mitigations: [
          {
            id: 'mit-atlas-5-prot',
            label: 'Delete Restraint & Retain Mutual Confidentiality Only',
            posture: 'Protective Counsel',
            rationale:
              'Eliminates antitrust and Indian Contract Act §27 invalidity while preserving strict protection against reverse-engineering or misuse of Provider Confidential Information.',
            proposedText:
              'Nothing in this Agreement shall restrict Customer or its Affiliates from independently developing, procuring, or utilizing software or services that perform similar functions, provided Customer does not use Provider’s Confidential Information or infringe Provider’s intellectual property rights in doing so.',
          },
          {
            id: 'mit-atlas-5-bal',
            label: 'Narrow Non-Solicitation of Dedicated Personnel (12 Months)',
            posture: 'Balanced Fallback',
            rationale:
              'Replaces competitive ban with a narrow mutual 12-month non-solicitation of directly assigned personnel (excluding general job postings).',
            proposedText:
              'During the Term and for twelve (12) months thereafter, neither party shall directly solicit for employment any personnel of the other party who was materially involved in performing or receiving Services hereunder, excluding responses to general public advertisements. No restriction shall apply to Customer’s procurement of competing software.',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
      {
        id: 'cl-atlas-6',
        dealId: 'deal-atlas-saas-2026',
        orderIndex: 6,
        sectionNumber: '14.2',
        title: 'Governing Law, Arbitration Seat & Interim Relief',
        originalText:
          'This Agreement shall be governed by the laws of the State of Delaware without regard to conflict of laws principles, and the parties submit to the exclusive jurisdiction of the state courts of Delaware.',
        currentText:
          'This Agreement shall be governed by the laws of the State of Delaware without regard to conflict of laws principles, and the parties submit to the exclusive jurisdiction of the state courts of Delaware.',
        severity: 'medium',
        status: 'pending',
        riskSummary:
          'US court judgments face reciprocity hurdles in India; international arbitration seat recommended.',
        detailedAnalysis:
          'While Delaware law is predictable for US transactions, US court judgments are not automatically enforceable as decrees in India under Section 44A of the Code of Civil Procedure, 1908 (the US is not a reciprocating territory, whereas the UK and Singapore are). In cross-border US–EU–UK–India deals, SIAC (Singapore) or LCIA (London) arbitration ensures New York Convention enforceability across all four jurisdictions.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'compliant',
            statuteRef: 'Delaware Law & FAA',
            finding: 'Enforceable in US federal/state courts.',
            requiredAction: 'Consider New York Convention arbitration if enforcing in India.',
          },
          {
            jurisdiction: 'EU',
            status: 'caution',
            statuteRef: 'Brussels I Recast / New York Convention',
            finding: 'Arbitral awards enjoy smoother recognition across EU member states than US judgments.',
            requiredAction: 'Consider LCIA/SIAC arbitration clause.',
          },
          {
            jurisdiction: 'UK',
            status: 'caution',
            statuteRef: 'English Arbitration Act 1996',
            finding: 'London seat offers strong judicial support and global enforceability.',
            requiredAction: 'Optional London seat compromise.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'Indian CPC §44A & Arbitration Act 1996',
            finding: 'US court judgments require fresh suit in India; New York Convention awards are directly enforceable.',
            requiredAction: 'Adopt SIAC or LCIA international arbitration seat.',
          },
        ],
        mitigations: [
          {
            id: 'mit-atlas-6-prot',
            label: 'LCIA London / SIAC Cross-Border Arbitration Seat',
            posture: 'Balanced Fallback',
            rationale:
              'Preserves substantive Delaware or English law while ensuring New York Convention arbitral enforcement across US, EU, UK, and India.',
            proposedText:
              'This Agreement shall be governed by the laws of the State of Delaware (or, solely with respect to mandatory statutory data protection claims, applicable local law in the EU, UK, or India). Any dispute arising out of or relating to this Agreement shall be finally resolved by arbitration administered by the Singapore International Arbitration Centre (SIAC) in accordance with the SIAC Rules, seated in Singapore (or London under LCIA Rules), with either party retaining the right to seek urgent interim injunctive relief in any court of competent jurisdiction.',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
    ],
    comments: [
      {
        id: 'cmt-1',
        dealId: 'deal-atlas-saas-2026',
        clauseId: 'cl-atlas-2',
        authorName: 'Sarah Chen',
        authorRole: 'Lead Commercial Counsel',
        authorColor: '#1E3A8A',
        body: 'We cannot sign off on Section 4.3 as drafted—our EU and India privacy teams flagged that model training on raw financial prompts violates both GDPR Art. 5 and DPDPA §6.',
        resolved: false,
        createdAt: '2026-12-05T08:52:00.000Z',
      },
      {
        id: 'cmt-2',
        dealId: 'deal-atlas-saas-2026',
        clauseId: 'cl-atlas-3',
        authorName: 'Arjun Mehta',
        authorRole: 'India & APAC Privacy Counsel',
        authorColor: '#0F766E',
        body: 'Applied the v1.1 cross-border transfer redline incorporating EU Module 2 SCCs, UK IDTA, and India DPDPA §16. Waiting on vendor confirmation of the 30-day objection window.',
        resolved: true,
        createdAt: NOW,
      },
    ],
    versions: [
      {
        id: 'ver-atlas-10',
        dealId: 'deal-atlas-saas-2026',
        versionNumber: 'v1.0',
        authorName: 'System Ingestion',
        authorRole: 'Initial Analysis',
        summary: 'Initial AI multi-jurisdictional baseline analysis across US, EU, UK, and India (6 clauses parsed, 4 critical/high risks flagged).',
        changedClauseIds: [
          'cl-atlas-1',
          'cl-atlas-2',
          'cl-atlas-3',
          'cl-atlas-4',
          'cl-atlas-5',
          'cl-atlas-6',
        ],
        clausesSnapshot: [
          {
            id: 'cl-atlas-1',
            sectionNumber: '1.1',
            title: 'Scope of Enterprise License & Affiliate Deployment',
            currentText:
              'Provider grants Customer and its named global Affiliates in the United States, the European Union, the United Kingdom, and India a non-exclusive, non-transferable right to access and use the Platform during the Subscription Term strictly for Customer’s internal business operations, subject to written seat allocations.',
            severity: 'clear',
            status: 'accepted',
          },
          {
            id: 'cl-atlas-2',
            sectionNumber: '4.3',
            title: 'Customer Data Usage & Foundation Model Training Rights',
            currentText:
              'Customer grants Provider a perpetual, irrevocable, worldwide, royalty-free license to process, aggregate, and utilize all Customer Data, prompts, and telemetry inputs to train, fine-tune, and commercialize Provider’s machine learning models and derivative services.',
            severity: 'critical',
            status: 'pending',
          },
          {
            id: 'cl-atlas-3',
            sectionNumber: '7.2',
            title: 'Cross-Border Data Transfers & Sub-Processor Governance',
            currentText:
              'Provider may transfer and store Customer Personal Data in any jurisdiction where Provider or its third-party sub-processors maintain facilities, and may appoint replacement sub-processors upon posting an updated webpage list without prior notice.',
            severity: 'high',
            status: 'pending',
          },
          {
            id: 'cl-atlas-4',
            sectionNumber: '9.1',
            title: 'Limitation of Liability & Asymmetric Indemnification',
            currentText:
              'Provider’s aggregate liability arising out of or related to this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim, including for data breaches and IP infringement. Customer shall indemnify Provider without limitation for any regulatory fines or third-party claims arising from Customer’s use of the Platform.',
            severity: 'critical',
            status: 'pending',
          },
          {
            id: 'cl-atlas-5',
            sectionNumber: '11.4',
            title: 'Post-Termination Non-Solicit & Competitive Restriction',
            currentText:
              'For a period of twenty-four (24) months following expiration or termination of this Agreement, Customer and its Affiliates shall not engage, build, or procure any competing automated treasury or contract analytics software anywhere in the world.',
            severity: 'high',
            status: 'pending',
          },
          {
            id: 'cl-atlas-6',
            sectionNumber: '14.2',
            title: 'Governing Law, Arbitration Seat & Interim Relief',
            currentText:
              'This Agreement shall be governed by the laws of the State of Delaware without regard to conflict of laws principles, and the parties submit to the exclusive jurisdiction of the state courts of Delaware.',
            severity: 'medium',
            status: 'pending',
          },
        ],
        createdAt: EARLIER,
      },
      {
        id: 'ver-atlas-11',
        dealId: 'deal-atlas-saas-2026',
        versionNumber: 'v1.1',
        authorName: 'Arjun Mehta',
        authorRole: 'India & APAC Privacy Counsel',
        summary: 'Mitigated Section 7.2 with EU Module 2 SCCs, UK IDTA, and India DPDPA §16 cross-border transfer protections.',
        changedClauseIds: ['cl-atlas-3'],
        clausesSnapshot: [
          {
            id: 'cl-atlas-1',
            sectionNumber: '1.1',
            title: 'Scope of Enterprise License & Affiliate Deployment',
            currentText:
              'Provider grants Customer and its named global Affiliates in the United States, the European Union, the United Kingdom, and India a non-exclusive, non-transferable right to access and use the Platform during the Subscription Term strictly for Customer’s internal business operations, subject to written seat allocations.',
            severity: 'clear',
            status: 'accepted',
          },
          {
            id: 'cl-atlas-2',
            sectionNumber: '4.3',
            title: 'Customer Data Usage & Foundation Model Training Rights',
            currentText:
              'Customer grants Provider a perpetual, irrevocable, worldwide, royalty-free license to process, aggregate, and utilize all Customer Data, prompts, and telemetry inputs to train, fine-tune, and commercialize Provider’s machine learning models and derivative services.',
            severity: 'critical',
            status: 'pending',
          },
          {
            id: 'cl-atlas-3',
            sectionNumber: '7.2',
            title: 'Cross-Border Data Transfers & Sub-Processor Governance',
            currentText:
              'Provider may transfer Customer Personal Data outside the originating jurisdiction solely pursuant to executed EU Standard Contractual Clauses (Module Two), the UK International Data Transfer Addendum, and India DPDPA 2023 Section 16 safeguards. Provider shall provide thirty (30) days prior written notice of any new sub-processor, and Customer may reasonably object on data protection grounds.',
            severity: 'low',
            status: 'mitigated',
          },
          {
            id: 'cl-atlas-4',
            sectionNumber: '9.1',
            title: 'Limitation of Liability & Asymmetric Indemnification',
            currentText:
              'Provider’s aggregate liability arising out of or related to this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim, including for data breaches and IP infringement. Customer shall indemnify Provider without limitation for any regulatory fines or third-party claims arising from Customer’s use of the Platform.',
            severity: 'critical',
            status: 'pending',
          },
          {
            id: 'cl-atlas-5',
            sectionNumber: '11.4',
            title: 'Post-Termination Non-Solicit & Competitive Restriction',
            currentText:
              'For a period of twenty-four (24) months following expiration or termination of this Agreement, Customer and its Affiliates shall not engage, build, or procure any competing automated treasury or contract analytics software anywhere in the world.',
            severity: 'high',
            status: 'pending',
          },
          {
            id: 'cl-atlas-6',
            sectionNumber: '14.2',
            title: 'Governing Law, Arbitration Seat & Interim Relief',
            currentText:
              'This Agreement shall be governed by the laws of the State of Delaware without regard to conflict of laws principles, and the parties submit to the exclusive jurisdiction of the state courts of Delaware.',
            severity: 'medium',
            status: 'pending',
          },
        ],
        createdAt: NOW,
      },
    ],
  },
  {
    deal: {
      id: 'deal-meridian-ma-2026',
      title: 'Project Meridian — Cross-Border Share Purchase Agreement',
      counterparty: 'NorthStar Acquisition Corp. (Delaware) & Solaris Tech India Pvt. Ltd.',
      category: 'Cross-Border M&A',
      jurisdictions: ['US', 'EU', 'UK', 'India'],
      posture: 'buyer_protective',
      executiveSummary:
        'Cross-border M&A Share Purchase Agreement acquiring engineering subsidiaries in London, Munich, and Bengaluru. Critical closing risks include missing India FEMA/RBI FC-TRS pricing & reporting conditions precedent, vague EU/UK TUPE employee consultation warranties, and an uncapped sandbagging / Material Adverse Effect exclusion.',
      currentVersion: 'v1.0',
      createdAt: EARLIER,
      updatedAt: EARLIER,
    },
    clauses: [
      {
        id: 'cl-mer-1',
        dealId: 'deal-meridian-ma-2026',
        orderIndex: 1,
        sectionNumber: '3.2',
        title: 'Purchase Price Adjustment & Foreign Exchange Closing Mechanics',
        originalText:
          'At Closing, Buyer shall wire the Closing Consideration in USD directly to Seller’s designated offshore account without withholding or adjustment for local statutory filings or valuation certificates.',
        currentText:
          'At Closing, Buyer shall wire the Closing Consideration in USD directly to Seller’s designated offshore account without withholding or adjustment for local statutory filings or valuation certificates.',
        severity: 'critical',
        status: 'pending',
        riskSummary:
          'Violates India FEMA Non-Debt Instruments Rules (FC-TRS valuation) and Income Tax Act §195 withholding.',
        detailedAnalysis:
          'Cross-border transfers involving shares of an Indian company require compliance with FEMA (Non-Debt Instruments) Rules 2019, including fair market value certification by a SEBI-registered Merchant Banker or Chartered Accountant, Form FC-TRS filing via AD Category-I Bank, and capital gains withholding tax analysis under Section 195 of the Indian Income Tax Act, 1961.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'caution',
            statuteRef: 'IRS FIRPTA / Tax Withholding',
            finding: 'Requires standard tax withholding authorization.',
            requiredAction: 'Include explicit statutory tax withholding carve-out.',
          },
          {
            jurisdiction: 'EU',
            status: 'compliant',
            statuteRef: 'EU FDI Screening Regulation',
            finding: 'Closing funds flow permitted subject to FDI clearance.',
            requiredAction: 'Coordinate closing conditions.',
          },
          {
            jurisdiction: 'UK',
            status: 'caution',
            statuteRef: 'UK NSI Act 2021 / Stamp Duty',
            finding: 'UK share transfer requires 0.5% stamp duty reserve.',
            requiredAction: 'Allocate UK stamp duty responsibility.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'FEMA NDI Rules 2019 & Income Tax Act §195',
            finding: 'Prohibits waiver of RBI FC-TRS valuation compliance and statutory tax deduction at source.',
            requiredAction: 'Insert FEMA valuation CP and tax withholding mechanics.',
          },
        ],
        mitigations: [
          {
            id: 'mit-mer-1-prot',
            label: 'Insert FEMA Valuation CP & Statutory Tax Withholding Clause',
            posture: 'Protective Counsel',
            rationale:
              'Protects Buyer against RBI compounding penalties and Indian tax secondary liability by conditioning Closing on FC-TRS valuation and §195 withholding.',
            proposedText:
              'Closing Consideration shall be paid net of any tax required to be deducted or withheld under applicable law (including Section 195 of the Indian Income Tax Act, 1961, supported by Seller’s valid tax residency certificate and Form 10F). Transfer of the Indian Subsidiary shares shall be strictly conditioned upon receipt of an independent FEMA fair market valuation certificate and timely submission of Form FC-TRS through the designated AD Category-I Bank.',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
      {
        id: 'cl-mer-2',
        dealId: 'deal-meridian-ma-2026',
        orderIndex: 2,
        sectionNumber: '6.4',
        title: 'IP Chain of Title & Open-Source Software Warranties',
        originalText:
          'To the best of Seller’s knowledge, the Company owns or has valid licenses to use all material intellectual property used in the Business, without further representation regarding moral rights or employee inventions.',
        currentText:
          'To the best of Seller’s knowledge, the Company owns or has valid licenses to use all material intellectual property used in the Business, without further representation regarding moral rights or employee inventions.',
        severity: 'high',
        status: 'pending',
        riskSummary:
          'Knowledge qualifier and omission of Indian Copyright Act §19(4) / UK Patents Act §39 creates IP chain-of-title gap.',
        detailedAnalysis:
          'Disclaiming employee invention and moral rights representations leaves Buyer exposed if Bengaluru, London, or Munich engineers retained background copyright or failed to execute statutory assignment deeds. Under Section 19(5)-(6) of the Indian Copyright Act, 1957, assignments lacking explicit territory and term default to India-only and 5 years unless drafted as worldwide and perpetual.',
        jurisdictions: [
          {
            jurisdiction: 'US',
            status: 'caution',
            statuteRef: 'US Copyright Act Work-Made-for-Hire',
            finding: 'Contractor IP requires express written present assignment.',
            requiredAction: 'Remove knowledge qualifier and verify PIIA agreements.',
          },
          {
            jurisdiction: 'EU',
            status: 'non_compliant',
            statuteRef: 'German Employee Inventions Act (ArbNErfG)',
            finding: 'Requires strict compliance with statutory German employee invention claiming.',
            requiredAction: 'Warrant ArbNErfG statutory compliance.',
          },
          {
            jurisdiction: 'UK',
            status: 'caution',
            statuteRef: 'UK Patents Act 1977 §39 & CDPA 1988',
            finding: 'Moral rights waivers should be confirmed for software/design assets.',
            requiredAction: 'Warrant full moral rights waivers where permissible.',
          },
          {
            jurisdiction: 'India',
            status: 'non_compliant',
            statuteRef: 'Indian Copyright Act 1957 §19(5)–(6)',
            finding: 'Missing express worldwide, perpetual assignment causes statutory 5-year reversion risk for contractors.',
            requiredAction: 'Warrant worldwide perpetual assignment overriding §19(5).',
          },
        ],
        mitigations: [
          {
            id: 'mit-mer-2-prot',
            label: 'Unqualified IP Title & Multi-Jurisdictional Invention Warranty',
            posture: 'Protective Counsel',
            rationale:
              'Removes knowledge qualifier and warrants valid worldwide perpetual IP assignments across US, Germany/EU, UK, and India Copyright Act §19.',
            proposedText:
              'The Company and its Subsidiaries exclusively own all right, title, and interest in all Owned Intellectual Property free and clear of all encumbrances. Every current and former employee and contractor in the US, EU (including compliance with the German Employee Inventions Act), UK, and India has executed a valid, enforceable, worldwide, and perpetual written present assignment of all Intellectual Property (expressly waiving any statutory reversion under Section 19(5)–(6) of the Indian Copyright Act, 1957 and waiving moral rights to the fullest extent permitted by law).',
          },
        ],
        updatedBy: null,
        updatedAt: EARLIER,
      },
    ],
    comments: [],
    versions: [
      {
        id: 'ver-mer-10',
        dealId: 'deal-meridian-ma-2026',
        versionNumber: 'v1.0',
        authorName: 'System Ingestion',
        authorRole: 'Initial Analysis',
        summary: 'Initial M&A Share Purchase Agreement analysis across Delaware, EU, UK, and India FEMA/IP regimes.',
        changedClauseIds: ['cl-mer-1', 'cl-mer-2'],
        clausesSnapshot: [
          {
            id: 'cl-mer-1',
            sectionNumber: '3.2',
            title: 'Purchase Price Adjustment & Foreign Exchange Closing Mechanics',
            currentText:
              'At Closing, Buyer shall wire the Closing Consideration in USD directly to Seller’s designated offshore account without withholding or adjustment for local statutory filings or valuation certificates.',
            severity: 'critical',
            status: 'pending',
          },
          {
            id: 'cl-mer-2',
            sectionNumber: '6.4',
            title: 'IP Chain of Title & Open-Source Software Warranties',
            currentText:
              'To the best of Seller’s knowledge, the Company owns or has valid licenses to use all material intellectual property used in the Business, without further representation regarding moral rights or employee inventions.',
            severity: 'high',
            status: 'pending',
          },
        ],
        createdAt: EARLIER,
      },
    ],
  },
];
