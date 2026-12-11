/**
 * Trustpilot invitation bootstrap (invitejs).
 * Literal <script> in HTML (not next/script alone) so Trustpilot’s domain
 * verifier can find invitejs + tp('register', …) in View Source / fetch.
 * Load site-wide when the key is set (Trustpilot’s recommended placement).
 */
import { normalizeTrustpilotIntegrationKey } from "@/lib/trustpilot"

export function TrustpilotInviteBootstrap({
  integrationKey,
}: {
  integrationKey: string | null | undefined
}) {
  const key = normalizeTrustpilotIntegrationKey(integrationKey)
  if (!key) return null

  const register = `(function(w,d,s,r,n){w.TrustpilotObject=n;w[n]=w[n]||function(){(w[n].q=w[n].q||[]).push(arguments)};
var done=0,tm,ev=['pointerdown','touchstart','keydown','scroll','mousemove','wheel'];
function load(){if(done)return;done=1;if(tm)clearTimeout(tm);for(var k=0;k<ev.length;k++)w.removeEventListener(ev[k],load);var a=d.createElement(s);a.async=1;a.src=r;a.type='text/java'+s;var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(a,f);}
for(var k=0;k<ev.length;k++)w.addEventListener(ev[k],load,{passive:true,once:true});
function arm(){if(!done)tm=setTimeout(load,6000);}
if(d.readyState==='complete'){arm();}else{w.addEventListener('load',arm,{once:true});}})(window,document,'script','https://invitejs.trustpilot.com/tp.min.js','tp');
tp('register', ${JSON.stringify(key)});`

  return (
    <script
      id="trustpilot-invite-bootstrap"
      dangerouslySetInnerHTML={{ __html: register }}
    />
  )
}
