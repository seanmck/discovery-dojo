import { readFile, writeFile } from "node:fs/promises";

const environment = process.argv[2];
const imageTag = process.argv[3];
const environments = new Set(["staging", "production"]);

if (!environments.has(environment)) {
  throw new Error("Expected environment to be staging or production");
}

if (!imageTag || !/^[0-9a-f]{40}$/.test(imageTag)) {
  throw new Error("Expected a full 40-character Git SHA");
}

const path = new URL(
  `../k8s/overlays/${environment}/kustomization.yaml`,
  import.meta.url,
);
const manifest = await readFile(path, "utf8");
const imageTagPattern = /(\n\s+newTag: )"?([0-9a-f]{40})"?(\n)/;
const currentTag = manifest.match(imageTagPattern)?.[2];

if (!currentTag) {
  throw new Error(
    `Could not find the ${environment} Kustomize image tag to update`,
  );
}

if (currentTag === imageTag) {
  process.exit(0);
}

await writeFile(
  path,
  manifest.replace(imageTagPattern, `$1"${imageTag}"$3`),
);
