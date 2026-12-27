import {useEffect} from 'react';
import {PlatformLayout} from './components/platform/PlatformLayout';
import {hydrateBillsFromApi} from './lib/billStore';
import {hydrateBriefingsFromApi} from './lib/briefingStore';
import {useRouter} from './lib/router';
import {BillAdminPage} from './pages/BillAdminPage';
import {BillDetailPage} from './pages/BillDetailPage';
import {BriefingAdminPage} from './pages/BriefingAdminPage';
import {DataOpsPage} from './pages/DataOpsPage';
import {VideoFirstLokLekha} from './pages/VideoFirstLokLekha';

/**
 * Single continuous public-facing experience on '/'.
 * Internal protected editorial review consoles remain cleanly isolated on
 * '/ops', '/today/parliament/admin', and '/bills/review' (plus '/bills/:id').
 */
export default function App() {
  const {pathname} = useRouter();

  // Hydrate real parliamentary records from the local SQLite backend API on load.
  useEffect(() => {
    void hydrateBriefingsFromApi();
    void hydrateBillsFromApi();
  }, []);

  useEffect(() => {
    if (pathname === '/ops') {
      document.documentElement.classList.add('platform-mode');
      document.title = 'Data Operations Console — LokLekha';
    } else if (pathname === '/today/parliament/admin') {
      document.documentElement.classList.add('platform-mode');
      document.title = 'Briefing Review Console — LokLekha';
    } else if (pathname === '/bills/review') {
      document.documentElement.classList.add('platform-mode');
      document.title = 'Bill Review Console — LokLekha';
    } else if (pathname.startsWith('/bills/') && pathname.length > '/bills/'.length) {
      document.documentElement.classList.add('platform-mode');
      document.title = 'Bill Legislative Record — LokLekha';
    }
  }, [pathname]);

  if (pathname === '/ops') {
    return (
      <PlatformLayout>
        <DataOpsPage />
      </PlatformLayout>
    );
  }

  if (pathname === '/today/parliament/admin') {
    return (
      <PlatformLayout>
        <BriefingAdminPage />
      </PlatformLayout>
    );
  }

  if (pathname === '/bills/review') {
    return (
      <PlatformLayout>
        <BillAdminPage />
      </PlatformLayout>
    );
  }

  if (pathname.startsWith('/bills/') && pathname.length > '/bills/'.length) {
    return (
      <PlatformLayout>
        <BillDetailPage billId={pathname.slice('/bills/'.length)} />
      </PlatformLayout>
    );
  }

  // Entire public experience lives directly ON the 60fps scroll-scrubbed video.
  return <VideoFirstLokLekha />;
}
