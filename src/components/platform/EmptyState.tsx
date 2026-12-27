import type {EvidenceType} from '../../data/navigation';
import {EvidenceTag} from './EvidenceTag';

interface EmptyStateProps {
  statusLabel: string;
  heading: string;
  explanation: string;
  plannedScope?: string[];
  primarySources?: string[];
  evidenceTypes?: EvidenceType[];
}

/**
 * Honest institutional empty state used wherever verified primary data
 * is not yet connected. Never displays fabricated figures or records.
 */
export function EmptyState({
  statusLabel,
  heading,
  explanation,
  plannedScope = [],
  primarySources = [],
  evidenceTypes = [],
}: EmptyStateProps) {
  return (
    <section
      aria-label={heading}
      className="rounded-sm border border-[#DDD2BF] bg-[#F3EDE2]/65 p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#1A365D]/25 bg-[#FBF8F3] px-2.5 py-1 font-mono text-[0.66rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#B85D16]" />
          {statusLabel}
        </span>
        {evidenceTypes.map((type) => (
          <EvidenceTag key={type} type={type} />
        ))}
      </div>

      <h2 className="mt-5 font-serif text-[1.65rem] font-medium leading-[1.2] text-[#1D1814]">
        {heading}
      </h2>

      <p className="mt-3 max-w-[66ch] font-sans text-[0.95rem] leading-[1.68] text-[#594E43]">
        {explanation}
      </p>

      {(plannedScope.length > 0 || primarySources.length > 0) && (
        <div className="mt-7 grid gap-6 border-t border-[#DDD2BF] pt-6 md:grid-cols-2">
          {plannedScope.length > 0 && (
            <div>
              <h3 className="font-mono text-[0.68rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
                Planned Record Structure
              </h3>
              <ul className="mt-3 space-y-2 text-[0.9rem] leading-[1.55] text-[#1D1814]">
                {plannedScope.map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-[#8F641B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {primarySources.length > 0 && (
            <div>
              <h3 className="font-mono text-[0.68rem] font-medium tracking-[0.12em] text-[#594E43] uppercase">
                Designated Primary Sources
              </h3>
              <ul className="mt-3 space-y-2 text-[0.9rem] leading-[1.55] text-[#1D1814]">
                {primarySources.map((src) => (
                  <li key={src} className="flex gap-2.5">
                    <span aria-hidden="true" className="mt-2 size-1 shrink-0 rounded-full bg-[#22543D]" />
                    <span>{src}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
