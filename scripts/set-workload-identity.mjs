import { readFile, writeFile } from "node:fs/promises";

const clientId = process.argv[2];
if (
  !clientId ||
  !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    clientId
  )
) {
  throw new Error("Expected an Azure managed identity client ID");
}

const path = new URL("../k8s/base/identity-config.yaml", import.meta.url);
const manifest = await readFile(path, "utf8");
const currentClientId = manifest.match(
  /\n\s+client-id: ([0-9a-f-]+)\n/i,
)?.[1];

if (currentClientId?.toLowerCase() === clientId.toLowerCase()) {
  process.exit(0);
}

const updated = manifest.replace(
  /(\n\s+client-id: )[0-9a-f-]+(\n)/i,
  `$1${clientId}$2`
);

if (updated === manifest) {
  throw new Error("Could not find the workload identity client ID to update");
}

await writeFile(path, updated);
