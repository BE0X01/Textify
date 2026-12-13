import { app, net, shell, type BrowserWindow } from "electron";
import type { UpdateStatus } from "./shared";

const releaseRoot = "https://github.com/BE0X01/Textify/releases";
const latestEndpoint =
  "https://api.github.com/repos/BE0X01/Textify/releases/latest";
const versionFormat = /^v?(\d+)\.(\d+)\.(\d+)$/;
type Release = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: { name: string; state: string }[];
};
type Update = { version: string; download: string };

function findInstaller(release: Release, matched: RegExpMatchArray): Update | undefined {
  const version = matched.slice(1).join(".");
  const names = [
    "Textify-Setup-" + version + ".exe",
    "Textify Setup " + version + ".exe",
  ];
  const name = names.find((filename) =>
    release.assets?.some(
      (asset) => asset.name === filename && asset.state === "uploaded",
    ),
  );
  if (!name) return;
  return {
    version,
    download:
      releaseRoot +
      "/download/" +
      encodeURIComponent(matched[0]) +
      "/" +
      encodeURIComponent(name),
  };
}

function compareVersion(latest: RegExpMatchArray, current: RegExpMatchArray) {
    for (const index of [1, 2, 3]) {
        const difference = Number(latest[index]) - Number(current[index]);
        if (difference !== 0) return Math.sign(difference);
    }
    return 0;
}

export function configureUpdates(win: BrowserWindow) {
  let update: Update | undefined;
  let inFlight: Promise<UpdateStatus> | undefined;

  function check() {
    inFlight ??= (async () => {
      const response = await net.fetch(latestEndpoint, {
        headers: { Accept: "application/vnd.github+json" },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok)
        throw Error(
          "GitHub에서 버전을 확인할 수 없습니다. (HTTP " +
            response.status +
            ")",
        );
      const release = (await response.json()) as Release;
      const current = app.getVersion();
      const currentVersion = current.match(versionFormat);
      const latestVersion = release.tag_name?.match(versionFormat);
      if (!currentVersion || !latestVersion || release.draft || release.prerelease) {
        throw Error("GitHub 릴리스에서 버전 정보를 확인할 수 없습니다.");
      }
      const comparison = compareVersion(latestVersion, currentVersion);
      update = comparison > 0 ? findInstaller(release, latestVersion) : undefined;
      if (!win.isDestroyed())
        win.webContents.send("textify:update", update?.version ?? null);
      return {
        current,
        latest: latestVersion.slice(1).join("."),
        comparison,
        canDownload: !!update,
      };
    })().finally(() => {
      inFlight = undefined;
    });
    return inFlight;
  }
  const checkInBackground = () => {
    void check().catch(() => {});
  };
  let initial: ReturnType<typeof setTimeout> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;
  win.once("closed", () => {
    clearTimeout(initial);
    clearInterval(interval);
  });

  return {
    start() {
      if (!app.isPackaged || initial) return;
      initial = setTimeout(checkInBackground, 4000);
      interval = setInterval(checkInBackground, 6 * 60 * 60 * 1000);
    },
    checkVersion: check,
    download() {
      return update ? shell.openExternal(update.download) : Promise.resolve();
    },
  };
}
