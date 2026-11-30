import { describe, it, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { buildRows, probeVersion } from "./build-info.js";
import { SPOTDL_MANIFEST } from "./manifest.js";

const dir = mkdtempSync(join(tmpdir(), "spotdl-build-info-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("build status rows", () => {
  it("shows the short commit CI stamped, and the yt-dlp it runs", () => {
    expect(
      buildRows(
        { ADDON_BUILD_COMMIT: "79c6d52a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e" },
        { spotdl: "4.2.11", ytdlp: "2026.11.20" },
      ),
    ).toEqual([
      { key: "build", label: "Build", value: "79c6d52" },
      { key: "spotdl", label: "spotDL", value: "4.2.11" },
      { key: "ytdlp", label: "yt-dlp", value: "2026.11.20" },
    ]);
  });

  it("says unknown rather than inventing a build or a version", () => {
    const none = { spotdl: null, ytdlp: null };
    const rows = buildRows({ ADDON_BUILD_COMMIT: "" }, none);
    expect(rows.map((r) => r.value)).toEqual(["unknown (not a CI image)", "unknown", "unknown"]);
    expect(buildRows({ ADDON_BUILD_COMMIT: "not a sha" }, none)[0].value).toBe("unknown (not a CI image)");
  });

  it("declares every row it emits in the manifest's statusFields", () => {
    const declared: string[] = SPOTDL_MANIFEST.statusFields.map((f) => f.key);
    for (const row of buildRows({}, { spotdl: null, ytdlp: null })) expect(declared).toContain(row.key);
  });
});

describe("probeVersion", () => {
  it("reads the first line a binary prints for --version", () => {
    const bin = join(dir, "fake-ytdlp");
    writeFileSync(bin, '#!/bin/sh\n[ "$1" = --version ] && printf "2026.11.20\\nextra\\n"\n', { mode: 0o755 });
    expect(probeVersion(bin)).toBe("2026.11.20");
  });

  it("is null for a binary that is missing or fails", () => {
    expect(probeVersion(join(dir, "missing"))).toBeNull();
    const bad = join(dir, "bad");
    writeFileSync(bad, "#!/bin/sh\nexit 3\n", { mode: 0o755 });
    expect(probeVersion(bad)).toBeNull();
  });
});

describe("the image carries its commit", () => {
  const root = resolve(import.meta.dir, "..");
  it("CI passes the commit and the Dockerfile turns it into the env the rows read", () => {
    expect(readFileSync(join(root, ".github/workflows/ci.yml"), "utf8")).toContain(
      "ADDON_BUILD_COMMIT=${{ github.sha }}",
    );
    const dockerfile = readFileSync(join(root, "Dockerfile"), "utf8");
    expect(dockerfile).toMatch(/^ARG ADDON_BUILD_COMMIT/m);
    expect(dockerfile).toMatch(/^ENV ADDON_BUILD_COMMIT=\$\{ADDON_BUILD_COMMIT\}$/m);
  });
});
