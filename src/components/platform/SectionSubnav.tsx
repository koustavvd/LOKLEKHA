import type {PrimarySectionConfig} from '../../data/navigation';
import {Link, isRouteActive, useRouter} from '../../lib/router';

export function SectionSubnav({section}: {section: PrimarySectionConfig}) {
  const {pathname} = useRouter();
  if (section.children.length === 0) return null;

  const overviewActive = isRouteActive(pathname, section.path, true);

  return (
    <nav
      aria-label={`${section.label} sections`}
      className="-mx-5 mb-10 overflow-x-auto border-b border-[#DDD2BF] px-5 sm:mx-0 sm:px-0"
    >
      <ul className="flex min-w-max items-center gap-6">
        <li>
          <Link
            to={section.path}
            aria-current={overviewActive ? 'page' : undefined}
            className={`inline-block border-b-2 py-3 text-[0.84rem] font-medium whitespace-nowrap transition-colors ${
              overviewActive
                ? 'border-[#1A365D] text-[#1A365D]'
                : 'border-transparent text-[#594E43] hover:border-[#BFB097] hover:text-[#1D1814]'
            }`}
          >
            Overview
          </Link>
        </li>
        {section.children.map((child) => {
          const active = isRouteActive(pathname, child.path, true);
          return (
            <li key={child.path}>
              <Link
                to={child.path}
                aria-current={active ? 'page' : undefined}
                className={`inline-block border-b-2 py-3 text-[0.84rem] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#1A365D] text-[#1A365D]'
                    : 'border-transparent text-[#594E43] hover:border-[#BFB097] hover:text-[#1D1814]'
                }`}
              >
                {child.shortLabel ?? child.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
