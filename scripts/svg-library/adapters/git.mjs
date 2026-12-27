/**
 * Files in a Git repository at a pinned commit.
 *
 * Nothing is checked out. The fetch leaves out files above the size limit, because some repositories hold hundreds of
 * megabytes of artwork that would be refused anyway. Git checks every object against its hash as it reads it.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const OUTPUT = { maxBuffer: 1024 * 1024 * 1024 };

export async function openGit(source, { cache, name, maxBytes }) {
  const folder = join(cache, `git-${name}`);
  const commit = source.pinnedCommit;
  const git = (args, options = {}) => execFileSync("git", ["-C", folder, ...args], { ...OUTPUT, stdio: ["pipe", "pipe", "pipe"], ...options });
  if (!existsSync(join(folder, ".git"))) {
    mkdirSync(folder, { recursive: true });
    git(["init", "-q"]);
    git(["remote", "add", "origin", source.repository]);
  }
  try { git(["cat-file", "-e", `${commit}^{commit}`], { env: { ...process.env, GIT_NO_LAZY_FETCH: "1" } }); } catch { git(["fetch", "-q", "--depth", "1", `--filter=blob:limit=${maxBytes}`, "origin", commit]); }

  const tree = new Map(git(["-c", "core.quotepath=false", "ls-tree", "-r", commit]).toString("utf8").trim().split("\n").map((line) => line.match(/^\d+ blob ([a-f\d]{40})\t(.+)$/)).filter(Boolean).map(([, sha, path]) => [path, sha]));
  const contents = new Map();
  /** Reads many files with one Git process. Files that the size limit left out stay missing. */
  function preload(paths) {
    const wanted = [...new Set(paths.map((path) => tree.get(path)))].filter((sha) => sha && !contents.has(sha));
    if (!wanted.length) return;
    const output = git(["cat-file", "--batch"], { input: `${wanted.join("\n")}\n`, env: { ...process.env, GIT_NO_LAZY_FETCH: "1" } });
    for (let at = 0; at < output.length;) {
      const end = output.indexOf(10, at);
      const [sha, type, size] = output.subarray(at, end).toString("utf8").split(" ");
      at = end + 1;
      if (type !== "blob") continue;
      contents.set(sha, output.subarray(at, at + Number(size)));
      at += Number(size) + 1;
    }
  }
  const inside = (folders) => [...tree.keys()].filter((path) => [folders].flat().some((item) => path === item || path.startsWith(`${item}/`)));
  // Metadata and the licence are needed whatever their size.
  const read = (path) => {
    const sha = tree.get(path);
    if (!sha) throw new Error(`${path} is not in ${name}`);
    if (!contents.has(sha)) contents.set(sha, git(["cat-file", "blob", sha]));
    return contents.get(sha);
  };
  preload(inside(source.metadataPaths ?? []));
  return {
    read,
    exists: (path) => tree.has(path),
    provenance: { sourceCommit: commit, sourceVersion: commit },
    list(variant) {
      const paths = inside(variant.sourceDirectory).filter((path) => path.endsWith(".svg"));
      preload(paths);
      return paths.map((path) => ({
        path, blobSha: tree.get(path), sourceUrl: `${source.repository}/blob/${commit}/${path.split("/").map(encodeURIComponent).join("/")}`,
        load: () => contents.get(tree.get(path)) ?? (() => { throw new Error(`larger than ${maxBytes} bytes`); })(),
      }));
    },
  };
}
