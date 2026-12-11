/**
 * Microsoft Clarity `<head>` bootstrap snippet.
 * Rendered as a literal `<script>` inside `<head>` (not next/script alone) so
 * Bing Webmaster Tools and Clarity's verifier find the tag in View Source /
 * initial HTML fetch, while remaining async and non-blocking.
 *
 * Security & privacy guards:
 * - Skips execution on staff portals (`/admin`, `/driver`) and sensitive
 *   booking/payment/PII routes (`/book/confirmation`, `/book/continue`,
 *   `/book/payment`, `/book/lookup`, `/bookings`, `/my-booking`), including
 *   locale-prefixed variants.
 * - Skips execution if sensitive query parameters (`token`, `email`,
 *   `payment_intent_client_secret`) are present in the URL.
 * - Defaults Clarity Consent API v2 (`ad_Storage`, `analytics_Storage`) to
 *   `denied` until `MicrosoftClarity` syncs the visitor's cookie choice.
 */

const CLARITY_ID_RE = /^[a-z0-9]{6,32}$/i

export function normalizeClarityProjectId(
  raw: string | null | undefined,
): string | null {
  const id = raw?.trim().toLowerCase() ?? ""
  if (!id || !CLARITY_ID_RE.test(id)) return null
  return id
}

export function MicrosoftClarityHead({
  projectId,
}: {
  projectId: string | null | undefined
}) {
  const id = normalizeClarityProjectId(projectId)
  if (!id) return null

  const snippet = `(function(c,l,a,r,i,t,y){
var p=c.location.pathname||"";
if(/^(\\/(it|de|pl|tr|uk|ru|en))?\\/(admin|driver|my-booking|bookings|book\\/(confirmation|continue|payment|lookup))(\\/|$)/i.test(p))return;
if(/[?&](token|email|payment_intent_client_secret)=/i.test(c.location.search||""))return;
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
c[a]('consentv2',{ad_Storage:'denied',analytics_Storage:'denied'});
var d=0,tm,ev=['pointerdown','touchstart','keydown','scroll','mousemove','wheel'];
function load(){if(d)return;d=1;if(tm)clearTimeout(tm);for(var k=0;k<ev.length;k++)c.removeEventListener(ev[k],load);t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);}
for(var k=0;k<ev.length;k++)c.addEventListener(ev[k],load,{passive:true,once:true});
function arm(){if(!d)tm=setTimeout(load,6000);}
if(l.readyState==='complete'){arm();}else{c.addEventListener('load',arm,{once:true});}
})(window, document, "clarity", "script", ${JSON.stringify(id)});`

  return (
    <script
      id="microsoft-clarity-head"
      dangerouslySetInnerHTML={{ __html: snippet }}
    />
  )
}
