import {Breadcrumbs, type BreadcrumbItem} from './Breadcrumbs';

interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  eyebrow: string;
  title: string;
  description: string;
  accent?: string;
  meta?: string;
}

export function PageHeader({
  breadcrumbs,
  eyebrow,
  title,
  description,
  accent = '#1A365D',
  meta,
}: PageHeaderProps) {
  return (
    <header className="mb-8 border-b border-[#DDD2BF] pb-8">
      {breadcrumbs && breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-mono text-[0.7rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          <span
            aria-hidden="true"
            className="inline-block size-1.5 rounded-full"
            style={{backgroundColor: accent}}
          />
          {eyebrow}
        </p>
        {meta && (
          <span className="inline-flex items-center rounded-sm border border-[#DDD2BF] bg-[#F3EDE2] px-2.5 py-0.5 font-mono text-[0.65rem] font-medium tracking-[0.08em] text-[#594E43] uppercase">
            {meta}
          </span>
        )}
      </div>

      <h1 className="mt-3 font-serif text-[clamp(2.25rem,4.5vw,3.35rem)] font-medium leading-[1.08] tracking-[-0.01em] text-[#1D1814]">
        {title}
      </h1>

      <p className="mt-4 max-w-[66ch] font-sans text-[1rem] leading-[1.68] text-[#594E43]">
        {description}
      </p>
    </header>
  );
}
