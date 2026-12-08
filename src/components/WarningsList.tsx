import { AlertTriangle } from 'lucide-react';
import type { ConversionWarning } from '../core/options';
import { STRINGS } from '../strings';

interface WarningsListProps {
  warnings: ConversionWarning[];
}

export function WarningsList({ warnings }: WarningsListProps) {
  return (
    <div aria-live="polite" aria-atomic="false" className="min-h-0">
      {warnings.length > 0 && (
        <div
          role="region"
          aria-label={STRINGS.warnings.heading}
          className="border-t border-[#E1E7E4] bg-[#FFFBEB] px-5 py-3.5 text-[#78350F] dark:border-[#222E35] dark:bg-[#231D11] dark:text-[#FDE68A]"
        >
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#92400E] dark:text-[#FCD34D]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {STRINGS.warnings.heading} ({warnings.length})
            </span>
          </div>
          <ul className="space-y-1 text-xs leading-relaxed">
            {warnings.map((w) => (
              <li key={w.code} className="max-w-3xl">
                {typeof w.line === 'number' && (
                  <span className="mr-1.5 font-medium tabular-nums text-[#92400E] dark:text-[#FCD34D]">
                    {STRINGS.warnings.linePrefix} {w.line}:
                  </span>
                )}
                <span>{w.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
