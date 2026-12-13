import { app, net, shell, type BrowserWindow } from "electron";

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

export function availableUpdate(
  release: Release,
  current: string,
): Update | undefined {
  const matched = release.tag_name?.match(versionFormat);
  const installed = current.match(versionFormat);
  if (!matched || !installed || release.draft || release.prerelease) return;
  const order = [1, 2, 3].map(
    (index) => Number(matched[index]) - Number(installed[index]),
  );
  if ((order.find((value) => value !== 0) ?? 0) <= 0) return;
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

export function configureUpdates(win: BrowserWindow) {
  let update: Update | undefined;
  let inFlight: Promise<Update | undefined> | undefined;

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
      update = availableUpdate(
        (await response.json()) as Release,
        app.getVersion(),
      );
      if (!win.isDestroyed())
        win.webContents.send("textify:update", update?.version ?? null);
      return update;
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
    async checkVersion() {
      return (await check())?.version ?? null;
    },
    download() {
      return update ? shell.openExternal(update.download) : Promise.resolve();
    },
  };
}
