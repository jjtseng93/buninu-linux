import { afterAll, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { download } from "../scripts/fetch.js";
import { fetchNpm, npmDownloadsDir, npmPackages, parseNpmPins } from "../scripts/fetch-npm.js";

const work = mkdtempSync(join(tmpdir(), "buninu-fetch-npm-"));
const body = Buffer.from("isolated archive-download fixture");
const sha256 = createHash("sha256").update(body).digest("hex");
let requests = 0;
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  fetch(request) {
    requests++;
    return new URL(request.url).pathname === "/missing"
      ? new Response("missing", { status: 404 }) : new Response(body);
  },
});
afterAll(() => { server.stop(true); rmSync(work, { recursive: true, force: true }); });
const url = `http://127.0.0.1:${server.port}/archive`;

const expectedPackages = [
  "buninu-browser", "buninu-land", "@drxiaozhi/casty",
  "@drxiaozhi/jspulse", "@drxiaozhi/jspinyin", "flea-qml",
].sort();

function expectPackageNames(keys) {
  // Strip the final version suffix, preserving the leading @ of scoped packages.
  expect(keys.map(key => key.replace(/@[^@]+$/, "")).sort()).toEqual(expectedPackages);
}

test("the pinned packages share an architecture-independent cache", () => {
  expect(npmPackages.map(pkg => pkg.name).sort()).toEqual(expectedPackages);
  expect(basename(npmDownloadsDir)).toBe("npm");
});

test("fetchNpm only delegates pinned downloads, without extracting or executing packages", async () => {
  const calls = [];
  const result = await fetchNpm({ downloadsDir: work, downloadFile: async (cfg, url, archive, sha256) => {
    calls.push({ cfg, url, archive, sha256 });
    return join(cfg.downloadsDir, archive);
  } });
  expect(calls).toEqual(npmPackages.map(({ url, archive, sha256 }) => ({ cfg: { downloadsDir: work }, url, archive, sha256 })));
  expect(result).toEqual(npmPackages.map(({ archive }) => join(work, archive)));
  for (const path of result) expect(existsSync(path)).toBe(false);
});

test("rejects malformed pins, floating versions, unsafe cache names and duplicate archives", () => {
  const block = `"example@1.0.0":\n  - https://registry.npmjs.org/example/-/example-1.0.0.tgz\n  - sha256:${sha256}`;
  for (const [from, to] of [["@1.0.0", "@latest"], ["@1.0.0", "@^1.0.0"], ["example@", "../bad@"], ["registry.npmjs.org", "example.invalid"], [sha256, "bad"], ['"example@1.0.0"', "example@1.0.0"]]) {
    expect(() => parseNpmPins(block.replace(from, to))).toThrow();
  }
  expect(() => parseNpmPins(`${block}\n\n${block}`)).toThrow();
  expect(() => parseNpmPins(block.split("\n").slice(0, 2).join("\n"))).toThrow();
  expect(() => parseNpmPins("")).toThrow();
  expect(parseNpmPins(`# Comment\r\n\r\n${block.replaceAll("\n", "\r\n")}\r\n`)[0].archive).toBe("example-1.0.0.tgz");
});

test("the Markdown manifest is directly parseable as YAML", () => {
  const text = readFileSync(new URL("../scripts/npm-packages.md", import.meta.url), "utf8");
  const yaml = Bun.YAML.parse(text);
  expectPackageNames(Object.keys(yaml));
});

const manifest = Bun.fileURLToPath(new URL("../scripts/npm-packages.md", import.meta.url));

function expectRenderedPins(output) {
  // A narrow terminal can wrap a package heading across lines.
  const text = Bun.stripANSI(output).replace(/\r?\n[ \t]*/g, "");
  expectPackageNames(Array.from(text.matchAll(/"([^"]+)":/g), match => match[1]));
}

test("Bun renders every npm pin to a pipe", () => {
  const result = Bun.spawnSync([process.execPath, manifest], { stdout: "pipe", stderr: "pipe" });
  expect(result.exitCode).toBe(0);
  expectRenderedPins(result.stdout.toString());
});

test.each([20, 40, 80, 160])("Bun renders every npm pin in a %i-column terminal", async cols => {
  const chunks = [];
  const { promise: drained, resolve: finish } = Promise.withResolvers();
  const child = Bun.spawn([process.execPath, manifest], {
    terminal: {
      cols, rows: 40,
      data(_, bytes) { chunks.push(Buffer.from(bytes)); },
      exit() { finish(); },
    },
  });
  try {
    const [code] = await Promise.all([child.exited, drained]);
    expect(code).toBe(0);
    expectRenderedPins(Buffer.concat(chunks).toString());
  } finally {
    child.terminal.close();
  }
});

test("valid cache is reused without a request; corrupt cache is repaired", async () => {
  const archive = "cache.tgz";
  const path = join(work, archive);
  const before = requests;
  await download({ downloadsDir: work }, url, archive, sha256);
  expect(requests).toBe(before + 1);
  expect(readFileSync(path).equals(body)).toBe(true);
  await download({ downloadsDir: work }, url, archive, sha256);
  expect(requests).toBe(before + 1);
  writeFileSync(path, "corrupt");
  await download({ downloadsDir: work }, url, archive, sha256);
  expect(requests).toBe(before + 2);
  expect(readFileSync(path).equals(body)).toBe(true);
  expect(existsSync(path + ".part")).toBe(false);
});

test("hash mismatch rejects the download and never promotes the partial archive", async () => {
  await expect(download({ downloadsDir: work }, url, "bad.tgz", "0".repeat(64))).rejects.toThrow("SHA-256");
  expect(existsSync(join(work, "bad.tgz"))).toBe(false);
  expect(existsSync(join(work, "bad.tgz.part"))).toBe(false);
});

test("HTTP failures do not create a final archive", async () => {
  await expect(download({ downloadsDir: work }, `http://127.0.0.1:${server.port}/missing`, "missing.tgz", sha256)).rejects.toThrow("HTTP 404");
  expect(existsSync(join(work, "missing.tgz"))).toBe(false);
});
