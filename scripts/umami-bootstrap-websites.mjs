#!/usr/bin/env node
// Registers the staging and production websites in Umami using the fixed IDs
// committed in the k8s ConfigMap patches. Idempotent.
//
//   UMAMI_URL=https://analytics.seanmck.dev UMAMI_USERNAME=admin \
//   UMAMI_PASSWORD=... node scripts/umami-bootstrap-websites.mjs

const base = (process.env.UMAMI_URL ?? "https://analytics.seanmck.dev").replace(/\/$/, "");
const { UMAMI_USERNAME: username, UMAMI_PASSWORD: password } = process.env;
if (!username || !password) {
  console.error("UMAMI_USERNAME and UMAMI_PASSWORD are required");
  process.exit(1);
}

const websites = [
  { id: "83c16b9a-84e7-46b4-9b8a-0da55c8791f2", name: "discovery-dojo-prod", domain: "dojo.seanmck.dev" },
  { id: "544a4ff0-d475-4766-9c31-0d3cc9a45060", name: "discovery-dojo-staging", domain: "dojo-staging.seanmck.dev" },
];

async function api(path, { token, ...init } = {}) {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  return res;
}

const login = await api("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ username, password }),
});
if (!login.ok) {
  console.error(`Login failed: ${login.status}`);
  process.exit(1);
}
const { token } = await login.json();

for (const site of websites) {
  const existing = await api(`/api/websites/${site.id}`, { token });
  // Umami answers 200 with a null body for unknown IDs.
  if (existing.ok && (await existing.json())?.id === site.id) {
    console.log(`exists  ${site.name}`);
    continue;
  }
  const res = await api("/api/websites", {
    token,
    method: "POST",
    body: JSON.stringify(site),
  });
  if (!res.ok) {
    console.error(`failed  ${site.name}: ${res.status} ${await res.text()}`);
    process.exitCode = 1;
  } else {
    console.log(`created ${site.name}`);
  }
}
