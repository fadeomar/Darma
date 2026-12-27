/** SVG files in an npm package. The tarball must match the integrity hash in the manifest. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export async function fetchPackage({ package: name, version, integrity }, cache) {
  const folder = join(cache, `npm-${name.replace(/[@/]/g, "_")}-${version}`);
  const root = join(folder, "package");
  if (existsSync(join(folder, "verified"))) return root;
  const response = await fetch(`https://registry.npmjs.org/${name}/-/${name.split("/").at(-1)}-${version}.tgz`);
  if (!response.ok) throw new Error(`npm answered ${response.status} for ${name}@${version}`);
  const data = Buffer.from(await response.arrayBuffer());
  const actual = `sha512-${createHash("sha512").update(data).digest("base64")}`;
  if (actual !== integrity) throw new Error(`${name}@${version} has integrity ${actual}, not the one in the manifest`);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "package.tgz"), data);
  // A relative name, because GNU tar reads "C:" as a remote host.
  execFileSync("tar", ["-xzf", "package.tgz"], { cwd: folder });
  writeFileSync(join(folder, "verified"), integrity);
  return root;
}

export async function openNpm(source, { cache }) {
  const root = await fetchPackage(source, cache);
  const still = source.stillPackage ? await fetchPackage(source.stillPackage, cache) : null;
  const read = (path) => readFileSync(join(root, path));
  return {
    read,
    exists: (path) => existsSync(join(root, path)),
    provenance: { sourceVersion: `${source.package}@${source.version}` },
    list: (variant) => readdirSync(join(root, variant.sourceDirectory), { recursive: true }).map((file) => file.replaceAll("\\", "/")).filter((file) => file.endsWith(".svg")).sort().map((file) => {
      const path = `${variant.sourceDirectory}/${file}`;
      return {
        path, sourceUrl: `https://unpkg.com/${source.package}@${source.version}/${path}`, load: () => read(path),
        loadStill: still && existsSync(join(still, path)) ? () => readFileSync(join(still, path)) : undefined,
      };
    }),
  };
}
