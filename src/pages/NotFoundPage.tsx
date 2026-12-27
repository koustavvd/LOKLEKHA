import {Link} from '../lib/router';

export function NotFoundPage() {
  return (
    <section className="max-w-[54ch] py-12">
      <p className="font-mono text-[0.68rem] font-medium tracking-[0.14em] text-[#B85D16] uppercase">
        404 · Page Not Found
      </p>
      <h1 className="mt-3 font-serif text-[clamp(2rem,4vw,2.9rem)] font-medium leading-[1.1] text-[#1D1814]">
        This page is not part of LokLekha.
      </h1>
      <p className="mt-4 text-[0.96rem] leading-[1.68] text-[#594E43]">
        The route you opened does not exist in the current platform structure. Return to the Today
        homepage or revisit the opening film.
      </p>
      <div className="mt-7 flex flex-wrap gap-5 font-mono text-[0.7rem] font-medium tracking-[0.1em] uppercase">
        <Link to="/today" className="text-[#1A365D] underline underline-offset-4">
          Go to Today →
        </Link>
        <Link to="/" className="text-[#594E43] hover:text-[#1D1814] hover:underline hover:underline-offset-4">
          Watch Opening Film
        </Link>
      </div>
    </section>
  );
}
