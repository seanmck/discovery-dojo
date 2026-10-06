import Script from "next/script";
import { connection } from "next/server";

// Reads runtime env (k8s ConfigMap) so one image serves staging and production
// with different Umami websites. Renders nothing unless both vars are set.
export async function UmamiScript() {
  await connection();

  const websiteId = process.env.UMAMI_WEBSITE_ID;
  const scriptUrl = process.env.UMAMI_SCRIPT_URL;
  if (!websiteId || !scriptUrl) return null;

  return (
    <Script
      src={scriptUrl}
      data-website-id={websiteId}
      data-domains={process.env.UMAMI_DOMAINS || undefined}
      strategy="afterInteractive"
    />
  );
}
