import { diffWordsWithSpace } from 'diff';
import type { Clause, ClauseComment, DealRoom } from '../types/contract.ts';

export interface DiffSegment {
  value: string;
  added?: boolean;
  removed?: boolean;
}

export function computeWordDiff(
  originalText: string,
  revisedText: string
): DiffSegment[] {
  return diffWordsWithSpace(originalText, revisedText).map((part) => ({
    value: part.value,
    added: part.added,
    removed: part.removed,
  }));
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildCleanAgreementText(
  deal: DealRoom,
  clauses: Clause[]
): string {
  const header = `${deal.title}\nCounterparty: ${deal.counterparty}\nVersion: ${deal.currentVersion}\nJurisdictions: ${deal.jurisdictions.join(', ')}\nExported: ${new Date().toISOString()}\n${'='.repeat(72)}\n\n`;
  const body = clauses
    .map(
      (c) => `Section ${c.sectionNumber} — ${c.title}\n\n${c.currentText}\n`
    )
    .join('\n------------------------------------------------------------------------\n\n');
  return header + body;
}

export function buildRedlineMarkdownReport(
  deal: DealRoom,
  clauses: Clause[],
  comments: ClauseComment[]
): string {
  const lines: string[] = [
    `# ${deal.title} — Redline & Risk Intelligence Report`,
    '',
    `- **Counterparty:** ${deal.counterparty}`,
    `- **Category:** ${deal.category}`,
    `- **Active Jurisdictions:** ${deal.jurisdictions.join(', ')}`,
    `- **Version:** ${deal.currentVersion}`,
    `- **Generated:** ${new Date().toUTCString()}`,
    '',
    `## Executive Risk Brief`,
    '',
    deal.executiveSummary,
    '',
    `---`,
    '',
    `## Clause-by-Clause Redlines & Jurisdictional Notes`,
    '',
  ];

  for (const clause of clauses) {
    lines.push(
      `### Section ${clause.sectionNumber} — ${clause.title} [${clause.severity.toUpperCase()} · ${clause.status.toUpperCase()}]`
    );
    lines.push('');

    if (clause.originalText.trim() !== clause.currentText.trim()) {
      const segments = computeWordDiff(clause.originalText, clause.currentText);
      const inlineRedline = segments
        .map((seg) => {
          if (seg.removed) return `~~${seg.value}~~`;
          if (seg.added) return `**${seg.value}**`;
          return seg.value;
        })
        .join('');
      lines.push(`**Redline Diff:**`);
      lines.push('');
      lines.push(inlineRedline);
    } else {
      lines.push(`**Current Text (Unmodified):**`);
      lines.push('');
      lines.push(clause.currentText);
    }

    lines.push('');
    lines.push(`**Risk Assessment:** ${clause.riskSummary}`);
    lines.push('');
    if (clause.jurisdictions.length > 0) {
      lines.push(`**Jurisdictional Compliance:**`);
      for (const j of clause.jurisdictions) {
        lines.push(
          `- **${j.jurisdiction}** (${j.status.replace('_', ' ')} — *${j.statuteRef}*): ${j.finding} Action: ${j.requiredAction}`
        );
      }
      lines.push('');
    }

    const clauseComments = comments.filter((c) => c.clauseId === clause.id);
    if (clauseComments.length > 0) {
      lines.push(`**Team Review Notes:**`);
      for (const c of clauseComments) {
        lines.push(
          `- ${c.authorName} (${c.authorRole})${c.resolved ? ' [Resolved]' : ''}: ${c.body}`
        );
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export function buildRedlineWordHtml(
  deal: DealRoom,
  clauses: Clause[],
  comments: ClauseComment[]
): string {
  const clauseHtml = clauses
    .map((clause) => {
      const hasDiff = clause.originalText.trim() !== clause.currentText.trim();
      const diffBody = hasDiff
        ? computeWordDiff(clause.originalText, clause.currentText)
            .map((seg) => {
              const safe = escapeHtml(seg.value);
              if (seg.removed) {
                return `<del style="color:#B91C1C;background:#FEE2E2;text-decoration:line-through;">${safe}</del>`;
              }
              if (seg.added) {
                return `<ins style="color:#15803D;background:#DCFCE7;text-decoration:underline;">${safe}</ins>`;
              }
              return safe;
            })
            .join('')
        : escapeHtml(clause.currentText);

      const jurisdictionRows = clause.jurisdictions
        .map(
          (j) =>
            `<tr>
              <td style="padding:6px 8px;border:1px solid #CBD5E1;font-weight:600;">${escapeHtml(j.jurisdiction)}</td>
              <td style="padding:6px 8px;border:1px solid #CBD5E1;">${escapeHtml(j.status.replace('_', ' '))}</td>
              <td style="padding:6px 8px;border:1px solid #CBD5E1;">${escapeHtml(j.statuteRef)}</td>
              <td style="padding:6px 8px;border:1px solid #CBD5E1;">${escapeHtml(j.finding)}</td>
            </tr>`
        )
        .join('');

      const clauseNotes = comments
        .filter((c) => c.clauseId === clause.id)
        .map(
          (c) =>
            `<li style="margin-bottom:4px;"><strong>${escapeHtml(c.authorName)}</strong> (${escapeHtml(c.authorRole)}): ${escapeHtml(c.body)}</li>`
        )
        .join('');

      return `
        <div style="margin-bottom:24px;padding-bottom:16px;border-bottom:1px solid #E2E8F0;">
          <h3 style="font-family:Arial,sans-serif;font-size:14pt;color:#0F172A;margin:0 0 6px 0;">
            Section ${escapeHtml(clause.sectionNumber)} — ${escapeHtml(clause.title)}
          </h3>
          <p style="font-family:Arial,sans-serif;font-size:9.5pt;color:#475569;margin:0 0 10px 0;">
            Severity: <strong>${escapeHtml(clause.severity.toUpperCase())}</strong> &middot; Status: <strong>${escapeHtml(clause.status.toUpperCase())}</strong>
          </p>
          <p style="font-family:Georgia,serif;font-size:11pt;line-height:1.6;color:#0F172A;margin:0 0 12px 0;">
            ${diffBody}
          </p>
          <p style="font-family:Arial,sans-serif;font-size:10pt;color:#334155;margin:0 0 8px 0;">
            <strong>Risk Note:</strong> ${escapeHtml(clause.riskSummary)}
          </p>
          ${
            jurisdictionRows
              ? `<table style="width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:9pt;margin-top:8px;">
                  <thead>
                    <tr style="background:#F1F5F9;">
                      <th style="padding:6px 8px;border:1px solid #CBD5E1;text-align:left;">Jurisdiction</th>
                      <th style="padding:6px 8px;border:1px solid #CBD5E1;text-align:left;">Status</th>
                      <th style="padding:6px 8px;border:1px solid #CBD5E1;text-align:left;">Statute</th>
                      <th style="padding:6px 8px;border:1px solid #CBD5E1;text-align:left;">Finding</th>
                    </tr>
                  </thead>
                  <tbody>${jurisdictionRows}</tbody>
                </table>`
              : ''
          }
          ${
            clauseNotes
              ? `<ul style="font-family:Arial,sans-serif;font-size:9.5pt;color:#334155;margin:10px 0 0 16px;">${clauseNotes}</ul>`
              : ''
          }
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(deal.title)} — Redline Report</title>
</head>
<body style="max-width:780px;margin:32px auto;font-family:Arial,sans-serif;color:#0F172A;">
  <h1 style="font-size:20pt;margin-bottom:6px;">${escapeHtml(deal.title)}</h1>
  <p style="font-size:10pt;color:#475569;margin-top:0;">
    Counterparty: ${escapeHtml(deal.counterparty)} &middot; Version ${escapeHtml(deal.currentVersion)} &middot; Jurisdictions: ${escapeHtml(deal.jurisdictions.join(', '))}
  </p>
  <div style="background:#F8FAFC;border:1px solid #E2E8F0;padding:12px 16px;margin:16px 0 24px 0;">
    <strong style="font-size:10.5pt;">Executive Brief</strong>
    <p style="font-size:10pt;line-height:1.5;margin:6px 0 0 0;">${escapeHtml(deal.executiveSummary)}</p>
  </div>
  ${clauseHtml}
</body>
</html>`;
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
