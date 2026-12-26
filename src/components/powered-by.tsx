/**
 * "Powered by Co-oppetition · Cooppetition.com" at the bottom of every screen (root layout),
 * for every company, white-label ones included. Neutral colours, not the company's brand.
 */
export function PoweredBy() {
  return (
    <footer className="powered-by border-t border-stone-200 px-4 py-3 text-center text-xs text-stone-500">
      Powered by Co-oppetition ·{" "}
      <a href="https://www.cooppetition.com" target="_blank" rel="noopener" className="underline">
        Cooppetition.com
      </a>
    </footer>
  );
}
