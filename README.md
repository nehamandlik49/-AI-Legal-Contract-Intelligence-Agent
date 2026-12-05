# LexVanguard — AI Legal Contract Intelligence & Deal Room

LexVanguard is a full-stack AI Legal Contract Intelligence workstation built for cross-border M&A and Enterprise SaaS negotiations across **United States**, **European Union**, **United Kingdom**, and **India** jurisdictions.

---

## 1. Problem Statement

Cross-border legal teams negotiating Master Services Agreements (MSAs), Data Processing Addenda (DPAs), and Share Purchase Agreements (SPAs) face fragmented review workflows:

- **Hidden Multi-Jurisdictional Conflicts**: A clause acceptable in Delaware may be void under Section 27 of the Indian Contract Act, 1872, violate India's Digital Personal Data Protection Act (DPDPA) 2023, breach EU GDPR Chapter V transfer restrictions, or conflict with UK UCTA 1977 statutory carve-outs.
- **Manual Redlining Overhead**: Counsel spend hours drafting fallback language and tracking word-level diffs across email attachments.
- **Broken Audit Trails**: Ad-hoc document copies lose track of who modified which clause, under what rationale, and when.

LexVanguard unifies AI clause-level risk intelligence, ready-to-apply mitigation redlines, real-time team collaboration, and immutable automated version tracking in a single deal room.

---

## 2. Requirements

### Functional Requirements
1. **Multi-Format Contract Ingestion**: Upload `.pdf`, `.docx`, `.txt`, or `.md` agreements or paste raw contract text directly.
2. **Multi-Jurisdictional Risk Analysis**: Segment contracts into numbered clauses and evaluate compliance across **US** (Delaware Corporate Law, CCPA/CPRA), **EU** (GDPR, EU AI Act, SCCs), **UK** (English Contract Law, UK GDPR, UCTA 1977), and **India** (DPDPA 2023, Indian Contract Act 1872, FEMA NDI Rules 2019, Copyright Act 1957).
3. **AI Mitigation Drafting & Word-Level Redlines**: Generate *Protective Counsel* and *Balanced Fallback* alternatives, draft custom clause rewrites on demand, and render exact word-level diffs.
4. **Role-Based Access Control (RBAC)**: Enforce server-verified session roles (`Lead Cross-Border Counsel`, `Privacy & Compliance Counsel`, `Commercial Counsel`, `Read-Only Observer`) without blocking shareable deal-room collaboration.
5. **Automated Version History & Rollback**: Record an immutable snapshot (`v1.0`, `v1.1`, ...) on every clause edit or mitigation, compare any two versions side-by-side, and restore prior snapshots safely as forward checkpoints.
6. **Real-Time Collaboration**: Sync clause updates, threaded comments, and live reviewer cursor focus across connected browsers via WebSockets.
7. **Redline & Clean Export**: Export Word-ready `.doc` redline reports, `.md` audit briefs, and clean `.txt` agreements.

### Non-Functional Requirements
- **Security**: Server-only Gemini API execution, HMAC-SHA256 signed session tokens, parameterized SQLite queries, in-memory file validation, and XSS-safe HTML/React rendering.
- **Reliability**: WAL-enabled SQLite persistence and automatic WebSocket reconnection with full state resync.

---

## 3. Architecture

LexVanguard separates presentation, real-time synchronization, AI intelligence, document parsing, authentication, and database persistence into modular layers:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       React SPA Client (Vite + Tailwind)                │
│  ClauseNavigator · ContractCanvas · InspectorPane · JurisdictionMatrix  │
│  VersionHistoryView · DealRoomsView · NewAnalysisModal · ExportModal    │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ HTTP REST (/api/*) + WebSocket (/ws)
┌──────────────────────────────────▼──────────────────────────────────────┐
│                   Express + WebSocket Server (Port 3000)                │
│                                                                         │
│  ┌────────────────┐  ┌─────────────────┐  ┌──────────────────────────┐  │
│  │ Auth & RBAC    │  │ Document Parser │  │ Gemini AI Legal Engine   │  │
│  │ (auth.ts)      │  │ (documentParser)│  │ (gemini.ts)              │  │
│  └───────┬────────┘  └────────┬────────┘  └─────────────┬────────────┘  │
│          │                    │                         │               │
│          └────────────────────┼─────────────────────────┘               │
│                               │                                         │
│                    ┌──────────▼──────────┐                              │
│                    │ SQLite Persistence  │                              │
│                    │ (db.ts + WAL mode)  │                              │
│                    └─────────────────────┘                              │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ Server-Side Only (GEMINI_API_KEY)
                                   ▼
                         Google Gemini API
                        (gemini-4-hydrogen)
```

### Core Modules
1. **`src/server/auth.ts`**: HMAC-SHA256 session token issuance/verification and Express RBAC middleware (`requireSession`, `requirePermission`).
2. **`src/server/documentParser.ts`**: Safe in-memory extraction for `.pdf` (`pdf-parse`), `.docx` (`mammoth`), `.txt`, and `.md` files with size/extension enforcement.
3. **`src/server/gemini.ts`**: Structured Gemini 4 Hydrogen prompts & JSON schemas for clause analysis, custom redlines, and contextual Counsel Q&A.
4. **`src/server/db.ts`**: SQLite schema initialization, WAL configuration, seeded cross-border deals, transactional clause/version mutations, and rollback logic.
5. **`src/server/app.ts`**: Modular Express REST API (12 endpoints) cleanly decoupled from transport startup for automated HTTP testing.
6. **`server.ts` & `src/hooks/useDealRoomSocket.ts`**: Authoritative WebSocket room sync, presence tracking, and optimistic client reconciliation.
7. **`src/utils/redline.ts`**: Deterministic word-level diff engine (`diff`) and safe `.doc` / `.md` / `.txt` export builders.

---

## 4. Database Design

Persisted in SQLite (`data/lexvanguard.db`, configurable via `LEXVANGUARD_DB_PATH`) with `foreign_keys = ON` and `journal_mode = WAL`:

- **`deals`**: `id (PK)`, `title`, `counterparty`, `category`, `jurisdictions_json`, `posture`, `executive_summary`, `current_version`, `created_at`, `updated_at`
- **`clauses`**: `id (PK)`, `deal_id (FK -> deals.id CASCADE)`, `order_index`, `section_number`, `title`, `original_text`, `current_text`, `severity`, `status`, `risk_summary`, `detailed_analysis`, `jurisdictions_json`, `mitigations_json`, `applied_mitigation_label`, `updated_by`, `updated_at`
- **`comments`**: `id (PK)`, `deal_id (FK)`, `clause_id (FK)`, `author_name`, `author_role`, `author_color`, `body`, `resolved`, `created_at`
- **`versions`**: `id (PK)`, `deal_id (FK)`, `version_number`, `author_name`, `author_role`, `summary`, `changed_clause_ids_json`, `clauses_snapshot_json`, `created_at`

Every clause modification executes inside a single SQLite transaction that updates the clause, increments the deal version (`v1.0` -> `v1.1`), and appends an immutable snapshot to `versions`.

---

## 5. APIs & WebSocket Protocol

### REST Endpoints (`/api/*`)

| Method | Endpoint | Auth / Role | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server liveness check |
| `POST` | `/api/auth/session` | Public | Issue signed Bearer token & role claims |
| `GET` | `/api/deals` | Public | List deal rooms with severity counts |
| `GET` | `/api/deals/:dealId` | Public | Fetch full deal state, versions, comments, presence |
| `POST` | `/api/extract-file` | Public | Parse uploaded `.pdf`/`.docx`/`.txt`/`.md` into text |
| `POST` | `/api/deals/analyze` | `canAnalyzeContract` | Run Gemini AI analysis and create deal room |
| `DELETE` | `/api/deals/:dealId` | `canDeleteDeal` (Lead only) | Delete a deal room |
| `PATCH` | `/api/deals/:dealId/clauses/:clauseId` | `canEditClauses` | Update clause text/status and record version |
| `POST` | `/api/deals/:dealId/clauses/:clauseId/custom-mitigation` | `canEditClauses` | Generate & apply custom AI redline |
| `POST` | `/api/deals/:dealId/counsel` | Public | Context-aware AI Counsel Q&A |
| `POST` | `/api/deals/:dealId/versions/:versionId/restore` | `canRestoreVersion` (Lead only) | Restore historical snapshot as forward checkpoint |
| `POST` / `PATCH` | `/api/deals/:dealId/comments` | `canComment` | Create or resolve threaded clause notes |

### WebSocket Events (`/ws`)
- Client -> Server: `room:join`, `presence:focus`, `clause:update`, `comment:add`, `comment:toggle`
- Server -> Client: `deal:sync`, `presence:updated`, `clause:updated`, `comment:added`, `comment:updated`, `room:error`

---

## 6. Setup & Configuration

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Environment variables** (configure via secrets / `.env`):
   - `GEMINI_API_KEY`: Google Gemini API key (required on server for AI analysis and Counsel Q&A).
   - `SESSION_SECRET` *(optional)*: HMAC signing secret for session tokens (defaults to an ephemeral cryptographic secret at runtime).
3. **Run in development** (Express + WebSockets + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

---

## 7. Testing & CI/CD

Run the automated test suite (`node --test`):

```bash
npm test
```

The test suite includes **15 automated tests** across three files:
- `tests/redline.test.ts`: Word-level diffing, clean agreement generation, Markdown report formatting, and XSS escaping in `.doc` exports.
- `tests/auth-and-parser.test.ts`: HMAC session token signing/verification, tampered token rejection, RBAC role restrictions, and document parser validation.
- `tests/db-and-api.test.ts`: Isolated SQLite database persistence, automated version increments, snapshot rollback, comment idempotency, and HTTP integration tests verifying `401`, `403` RBAC blocks, `404`, and `200` lifecycles.

CI/CD is configured in `.github/workflows/ci.yml` to run `npm ci`, `npm run lint`, `npm test`, and `npm run build` on pushes and pull requests.

---

## 8. AI Usage

LexVanguard uses the official `@google/genai` SDK strictly on the server with **`gemini-4-hydrogen`**:
- **Contract Analysis (`ThinkingLevel.HIGH`)**: Uses a strict `Type.OBJECT` `responseSchema` to segment raw agreements into structured clauses, score severity (`critical`, `high`, `medium`, `low`, `clear`), cite regional statutes across **US**, **EU**, **UK**, and **India**, and synthesize two negotiation postures (*Protective Counsel* and *Balanced Fallback*).
- **Custom Redlining (`ThinkingLevel.MEDIUM`)**: Generates tailored replacement language from counsel drafting instructions.
- **Counsel Q&A (`ThinkingLevel.MEDIUM`)**: Grounded in the active clause, deal posture, and multi-jurisdictional statutes, returning concise analysis, statute citations, and one-click applicable clause text.

---

## 9. Deployment

### Option A: Deploy on Vercel (Serverless + Static Vite SPA)

LexVanguard includes `vercel.json`, `.vercelignore`, `engines.node: "22.x"`, and `api/[...path].ts` for zero-config Vercel deployment:

1. Push your repository to GitHub and import it in Vercel (or run `npx vercel`).
2. Add the environment variable `GEMINI_API_KEY` (and optional `SESSION_SECRET`) in **Vercel Project Settings -> Environment Variables**.
3. Deploy: Vercel automatically runs `npm run build` (`dist/`) and routes all `/api/*` requests through `api/[...path].ts`. On Vercel serverless, `db.ts` automatically activates a zero-native-dependency store persisted to `/tmp/lexvanguard-store.json` (and lazy-loads document parsers), while the client automatically switches from WebSockets to HTTP sync.

### Option B: Deploy on Node.js / Cloud Run (Full WebSocket Server)

Build the production frontend bundle and start the unified Express + WebSocket server on port `3000`:

```bash
npm run build
NODE_ENV=production npm start
```

