import type {EvidenceType} from '../../data/navigation';

const STYLES: Record<EvidenceType, string> = {
  'Official Record': 'border-[#22543D]/30 bg-[#22543D]/8 text-[#1D4733]',
  'Government Claim': 'border-[#8F641B]/30 bg-[#C99A45]/10 text-[#6D4B13]',
  'Opposition Statement': 'border-[#1A365D]/30 bg-[#1A365D]/8 text-[#1A365D]',
  'Independent Research': 'border-[#1A365D]/25 bg-[#F3EDE2] text-[#1A365D]',
  'LokLekha Analysis': 'border-[#594E43]/25 bg-[#EAE1D2]/70 text-[#3E352D]',
  'AI-Assisted': 'border-[#B85D16]/30 bg-[#B85D16]/8 text-[#8C450E]',
};

export function EvidenceTag({type}: {type: EvidenceType}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-mono text-[0.65rem] font-medium tracking-[0.06em] uppercase ${STYLES[type]}`}
    >
      {type}
    </span>
  );
}
