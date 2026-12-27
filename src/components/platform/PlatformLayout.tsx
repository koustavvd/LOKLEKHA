import type {ReactNode} from 'react';
import {PlatformFooter} from './PlatformFooter';
import {PlatformHeader} from './PlatformHeader';

export function PlatformLayout({children}: {children: ReactNode}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF8F3] text-[#1D1814]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-sm focus:bg-[#1A365D] focus:px-4 focus:py-2 focus:text-[0.85rem] focus:text-[#FBF8F3]"
      >
        Skip to main content
      </a>
      <PlatformHeader />
      <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-10 md:px-8 md:py-14">
        {children}
      </main>
      <PlatformFooter />
    </div>
  );
}
