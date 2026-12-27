import {
  REPORT_STATUS_META,
  type ReportStatus,
  type SittingStatus,
  type VerificationStatus,
} from '../../data/briefingSchema';

export function ReportStatusBadge({status}: {status: ReportStatus}) {
  const meta = REPORT_STATUS_META[status];
  return (
    <span
      title={meta.description}
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 font-mono text-[0.64rem] font-medium tracking-[0.08em] uppercase ${meta.tone}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />
      {meta.label}
    </span>
  );
}

const SITTING_LABELS: Record<SittingStatus, string> = {
  sitting: 'Sitting Day',
  non_sitting: 'Non-Sitting Day (Verified)',
  adjourned: 'Adjourned',
  recess: 'Parliament in Recess',
  unknown: 'Sitting Status Unverified',
};

export function SittingStatusBadge({status}: {status: SittingStatus}) {
  const tone =
    status === 'sitting'
      ? 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]'
      : status === 'unknown'
        ? 'border-[#DDD2BF] bg-[#FBF8F3] text-[#6F6254]'
        : 'border-[#8F641B]/30 bg-[#C99A45]/10 text-[#6D4B13]';
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.62rem] font-medium tracking-[0.08em] uppercase ${tone}`}
    >
      {SITTING_LABELS[status]}
    </span>
  );
}

export function VerificationBadge({status}: {status: VerificationStatus}) {
  const map: Record<VerificationStatus, {label: string; cls: string}> = {
    verified: {
      label: 'Verified',
      cls: 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]',
    },
    unverified: {
      label: 'Unverified',
      cls: 'border-[#B85D16]/30 bg-[#B85D16]/8 text-[#8C450E]',
    },
    flagged: {
      label: 'Flagged for review',
      cls: 'border-[#8B2635]/30 bg-[#8B2635]/8 text-[#7A1E2C]',
    },
  };
  const m = map[status];
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.6rem] font-medium tracking-[0.08em] uppercase ${m.cls}`}
    >
      {m.label}
    </span>
  );
}
