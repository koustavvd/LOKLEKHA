import type {PrimarySectionConfig, SubRouteConfig} from '../data/navigation';
import {Link} from '../lib/router';
import {EmptyState} from '../components/platform/EmptyState';
import {PageHeader} from '../components/platform/PageHeader';
import {SectionSubnav} from '../components/platform/SectionSubnav';

interface SectionPageProps {
  section: PrimarySectionConfig;
  sub?: SubRouteConfig;
}

export function SectionPage({section, sub}: SectionPageProps) {
  if (sub) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[
            {label: 'Today', to: '/today'},
            {label: section.label, to: section.path},
            {label: sub.shortLabel ?? sub.label},
          ]}
          eyebrow={sub.eyebrow}
          title={sub.label}
          description={sub.description}
          accent={section.accent}
          meta={sub.stage}
        />

        <SectionSubnav section={section} />

        <EmptyState
          statusLabel="Data Not Connected Yet"
          heading={`No ${sub.label.toLowerCase()} records are loaded yet`}
          explanation="This route is prepared in the LokLekha platform structure so it can be implemented and verified against primary sources independently. No placeholder records, synthetic metrics, or fabricated political information are displayed here."
          plannedScope={sub.plannedScope}
          primarySources={sub.primarySources}
          evidenceTypes={sub.evidenceTypes}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        breadcrumbs={[{label: 'Today', to: '/today'}, {label: section.label}]}
        eyebrow={section.eyebrow}
        title={section.label}
        description={section.summary}
        accent={section.accent}
        meta={section.stage}
      />

      <SectionSubnav section={section} />

      <div className="mb-12">
        <h2 className="mb-5 font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#594E43] uppercase">
          Sub-Sections in {section.label}
        </h2>
        <div className="grid gap-px border border-[#DDD2BF] bg-[#DDD2BF] md:grid-cols-2 lg:grid-cols-3">
          {section.children.map((child) => (
            <Link
              key={child.path}
              to={child.path}
              className="group flex flex-col bg-[#FBF8F3] p-6 transition-colors hover:bg-[#F3EDE2]/75"
            >
              <span className="font-mono text-[0.62rem] tracking-[0.1em] text-[#6F6254] uppercase">
                {child.stage}
              </span>
              <h3 className="mt-3 font-serif text-[1.45rem] font-medium leading-[1.18] text-[#1D1814] group-hover:text-[#1A365D]">
                {child.label}
              </h3>
              <p className="mt-2.5 flex-1 text-[0.87rem] leading-[1.58] text-[#594E43]">
                {child.description}
              </p>
              <span className="mt-5 font-mono text-[0.66rem] font-medium tracking-[0.1em] text-[#1A365D] uppercase">
                Open section →
              </span>
            </Link>
          ))}
        </div>
      </div>

      <EmptyState
        statusLabel="Awaiting Source Integration"
        heading={`${section.label} overview records are not yet connected`}
        explanation="LokLekha publishes civic and parliamentary data only once sourced, structured, and verified against primary records. Browse individual sub-sections above to review the planned record structure and designated sources."
        plannedScope={section.overviewScope}
        primarySources={section.primarySources}
      />
    </div>
  );
}
