import { readFile, writeFile } from "node:fs/promises";

const imageTag = process.argv[2];
if (!imageTag || !/^[0-9a-f]{40}$/.test(imageTag)) {
  throw new Error("Expected a full 40-character Git SHA");
}

const path = new URL("../k8s/kustomization.yaml", import.meta.url);
const manifest = await readFile(path, "utf8");
const imageTagPattern = /(\n\s+newTag: )([0-9a-f]{40})(\n)/;
const currentTag = manifest.match(imageTagPattern)?.[2];

if (!currentTag) {
  throw new Error("Could not find the Kustomize image tag to update");
}

if (currentTag === imageTag) {
  process.exit(0);
}

const updated = manifest.replace(
  imageTagPattern,
  `$1${imageTag}$3`
);

await writeFile(path, updated);
