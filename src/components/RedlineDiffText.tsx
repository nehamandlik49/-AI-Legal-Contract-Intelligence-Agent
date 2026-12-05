import { useMemo } from 'react';
import { computeWordDiff } from '../utils/redline.ts';

interface RedlineDiffTextProps {
  originalText: string;
  revisedText: string;
  className?: string;
}

export function RedlineDiffText({
  originalText,
  revisedText,
  className = '',
}: RedlineDiffTextProps) {
  const segments = useMemo(
    () => computeWordDiff(originalText, revisedText),
    [originalText, revisedText]
  );

  if (originalText.trim() === revisedText.trim()) {
    return <span className={className}>{revisedText}</span>;
  }

  return (
    <span className={className}>
      {segments.map((segment, idx) => {
        if (segment.removed) {
          return (
            <del
              key={idx}
              className="bg-red-50 text-[#DC2626] line-through decoration-[#DC2626]/70 px-0.5 rounded-xs"
            >
              {segment.value}
            </del>
          );
        }
        if (segment.added) {
          return (
            <ins
              key={idx}
              className="bg-emerald-50 text-[#15803D] underline decoration-[#16A34A]/60 underline-offset-2 px-0.5 rounded-xs"
            >
              {segment.value}
            </ins>
          );
        }
        return <span key={idx}>{segment.value}</span>;
      })}
    </span>
  );
}
