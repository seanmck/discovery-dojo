import { readFile } from "node:fs/promises";

const environment = process.argv[2];
const expectedTag = process.argv[3];
const environments = new Set(["staging", "production"]);

if (!environments.has(environment)) {
  throw new Error("Expected environment to be staging or production");
}

if (!expectedTag || !/^[0-9a-f]{40}$/.test(expectedTag)) {
  throw new Error("Expected a full 40-character Git SHA");
}

const path = new URL(
  `../k8s/overlays/${environment}/kustomization.yaml`,
  import.meta.url,
);
const manifest = await readFile(path, "utf8");
const currentTag = manifest.match(
  /\n\s+newTag: "?([0-9a-f]{40})"?\n/,
)?.[1];

if (currentTag !== expectedTag) {
  throw new Error(
    `${environment} points to ${currentTag ?? "no valid image tag"}, expected ${expectedTag}`,
  );
}
