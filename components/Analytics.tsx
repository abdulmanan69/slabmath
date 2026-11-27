import { SITE } from '@/lib/site';

/**
 * Privacy-friendly analytics, script tag only, deferred so it never blocks render.
 * Off unless NEXT_PUBLIC_CF_BEACON_TOKEN or NEXT_PUBLIC_PLAUSIBLE_DOMAIN is set at build.
 */
export function Analytics() {
  const { cloudflareToken, plausibleDomain } = SITE.analytics;
  return (
    <>
      {cloudflareToken ? (
        <script
          defer
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: cloudflareToken })}
        />
      ) : null}
      {plausibleDomain ? <script defer data-domain={plausibleDomain} src="https://plausible.io/js/script.js" /> : null}
    </>
  );
}
