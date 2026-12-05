import { useState } from 'react';
import { Shield, X } from 'lucide-react';
import type { ReviewerIdentity } from '../hooks/useDealRoomSocket.ts';
import { type CounselRoleId, ROLE_DEFINITIONS } from '../types/contract.ts';

interface IdentityModalProps {
  identity: ReviewerIdentity;
  onSave: (name: string, roleId: CounselRoleId) => void;
  onClose: () => void;
}

const ROLE_OPTIONS: Array<{
  id: CounselRoleId;
  summary: string;
}> = [
  {
    id: 'lead_counsel',
    summary: 'Full access: analyze contracts, edit clauses, restore versions, delete deal rooms.',
  },
  {
    id: 'privacy_counsel',
    summary: 'Edit clauses, apply mitigations, resolve comments, and analyze contracts.',
  },
  {
    id: 'commercial_counsel',
    summary: 'Edit clauses, apply mitigations, resolve comments, and analyze contracts.',
  },
  {
    id: 'observer',
    summary: 'Read-only contract review, compliance matrix, and team comments.',
  },
];

export function IdentityModal({
  identity,
  onSave,
  onClose,
}: IdentityModalProps) {
  const [name, setName] = useState(identity.name);
  const [roleId, setRoleId] = useState<CounselRoleId>(identity.roleId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(name.trim(), roleId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4">
      <div className="w-full max-w-[460px] bg-white border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0F172A] inline-flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1E3A8A]" />
            Counsel Session &amp; Role Access
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 text-[#64748B] hover:text-[#0F172A] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#475569] leading-relaxed">
            Your display name and server-enforced counsel role govern live presence, audit trail attribution, and permitted deal room mutations.
          </p>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Priya Nair"
              className="w-full px-3 py-2 text-xs bg-white border border-[#E2E8F0] rounded-md text-[#0F172A] focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#0F172A]">
              Role &amp; Permission Tier
            </label>
            <div className="space-y-2">
              {ROLE_OPTIONS.map((opt) => {
                const def = ROLE_DEFINITIONS[opt.id];
                const selected = roleId === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`block p-3 rounded-md border cursor-pointer transition-colors ${
                      selected
                        ? 'border-[#1E3A8A] bg-[#FAF9F6]'
                        : 'border-[#E2E8F0] hover:bg-[#FAF9F6]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="counselRole"
                        value={opt.id}
                        checked={selected}
                        onChange={() => setRoleId(opt.id)}
                        className="accent-[#1E3A8A]"
                      />
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {def.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1 pl-5">
                      {opt.summary}
                    </p>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#475569] border border-[#E2E8F0] rounded-md hover:bg-[#F1F5F9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 text-xs font-medium text-white bg-[#1E3A8A] hover:bg-[#172554] disabled:opacity-50 rounded-md"
            >
              Update Session Role
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
