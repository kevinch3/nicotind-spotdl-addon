import { describe, it, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The image contract NicotinD core's compose relies on (core's
 * docs/deployment.md): `:edge` moves with main and is what the host runs,
 * `:release` moves with a v* tag and is what a self-hoster pins, and a red
 * test run publishes nothing. The weekly schedule exists because spotDL drives a
 * yt-dlp resolved from PyPI at build time, so without it a quiet week ships nothing.
 */
const ci = readFileSync(resolve(import.meta.dir, "../.github/workflows/ci.yml"), "utf8");
const job = (name: string) => {
  const start = ci.indexOf(`\n  ${name}:\n`);
  expect(start).toBeGreaterThan(-1);
  const rest = ci.slice(start + 1);
  const next = rest.slice(1).search(/\n  [a-z][\w-]*:\n/);
  return next === -1 ? rest : rest.slice(0, next + 1);
};

describe("image publishing contract", () => {
  const docker = job("docker");

  it("publishes only after the tests pass", () => {
    expect(docker).toMatch(/^\s+needs: ci$/m);
  });

  it("moves :edge with the default branch and :release with a v* tag", () => {
    expect(docker).toContain("type=raw,value=edge,enable={{is_default_branch}}");
    expect(docker).toContain("type=raw,value=release,enable=${{ startsWith(github.ref, 'refs/tags/v') }}");
  });

  it("rebuilds on a schedule, and can be run by hand", () => {
    expect(ci).toMatch(/^\s+schedule:\n\s+- cron: '[^']+'$/m);
    expect(ci).toMatch(/^\s+workflow_dispatch:$/m);
  });

  it("labels the image with the yt-dlp it was built with, the label the schedule compares", () => {
    expect(docker).toContain("org.nicotind.ytdlp.version=${{ steps.ytdlp.outputs.version }}");
    expect(docker).toContain('.config.Labels["org.nicotind.ytdlp.version"]');
  });

  it("never publishes from a pull request", () => {
    expect(docker).toContain("PUBLISH: ${{ github.event_name != 'pull_request' }}");
    expect(docker).toContain("push: ${{ env.PUBLISH == 'true' }}");
  });
});
