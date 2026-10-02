import { readFile, writeFile } from "node:fs/promises";

const imageTag = process.argv[2];
if (!imageTag || !/^[0-9a-f]{40}$/.test(imageTag)) {
  throw new Error("Expected a full 40-character Git SHA");
}

const path = new URL("../k8s/kustomization.yaml", import.meta.url);
const manifest = await readFile(path, "utf8");
const updated = manifest.replace(
  /(\n\s+newTag: )[0-9a-f]{40}(\n)/,
  `$1${imageTag}$2`
);

if (updated === manifest) {
  throw new Error("Could not find the Kustomize image tag to update");
}

await writeFile(path, updated);
