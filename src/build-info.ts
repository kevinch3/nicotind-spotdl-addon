import { spawnSync } from "node:child_process";

/** One row of the protocol's `GET status` panel, which core renders as-is. */
export interface StatusRow {
  key: string;
  label: string;
  value: string;
}

/**
 * What this running copy is: the commit its image was built from (CI stamps
 * `ADDON_BUILD_COMMIT`), the spotDL it runs, and the yt-dlp spotDL drives. The
 * manifest's version does not move between `:edge` builds, so it cannot say
 * whether the host already runs a fix. These rows can, from the Plugins page.
 */
export function buildRows(
  env: NodeJS.ProcessEnv,
  versions: { spotdl: string | null; ytdlp: string | null },
): StatusRow[] {
  const commit = env.ADDON_BUILD_COMMIT?.trim();
  return [
    {
      key: "build",
      label: "Build",
      value: commit && /^[0-9a-f]{7,40}$/.test(commit) ? commit.slice(0, 7) : "unknown (not a CI image)",
    },
    { key: "spotdl", label: "spotDL", value: versions.spotdl ?? "unknown" },
    { key: "ytdlp", label: "yt-dlp", value: versions.ytdlp ?? "unknown" },
  ];
}

/** `<binary> --version`, once; null when it cannot be run. */
export function probeVersion(binary: string): string | null {
  const r = spawnSync(binary, ["--version"], { encoding: "utf8", timeout: 15_000 });
  const out = r.status === 0 ? r.stdout?.trim().split("\n")[0] : "";
  return out || null;
}
