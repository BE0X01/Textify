import { contextBridge, ipcRenderer, webUtils } from "electron";
import type { Desktop, Preferences } from "./shared";

const api: Desktop = {
  checkUpdate: () => ipcRenderer.invoke("textify:check-update"),
  downloadUpdate: () => ipcRenderer.invoke("textify:download-update"),
  onUpdate: (handler) =>
    ipcRenderer.on("textify:update", (_event, version) => handler(version)),
  menu: (bottom) => ipcRenderer.invoke("textify:menu", bottom),
  preferences: (settings, section, protectedImages) =>
    ipcRenderer.invoke("textify:preferences", settings, section, protectedImages),
  imageFilePath: (file) => webUtils.getPathForFile(file),
  imageThumbnail: (type, value, previous) => ipcRenderer.invoke("textify:image-thumbnail", type, value, previous),
  captureImage: (source) => ipcRenderer.invoke("textify:image-capture", source),
  imageAction: (type, value, action) => ipcRenderer.invoke("textify:image-action", type, value, action),
  imageMenu: () => ipcRenderer.invoke("textify:image-menu"),
  onInterceptedKey: (handler) =>
    ipcRenderer.on("textify:intercepted-key", (_event, key) => handler(key)),
  onZoom: (handler) =>
    ipcRenderer.on("textify:zoom", (_event, percent) => handler(percent)),
  onPreferences: (handler) =>
    ipcRenderer.on("textify:preferences-saved", (_event, settings) =>
      handler(settings),
    ),
  start: () => ipcRenderer.invoke("textify:start"),
  open: () => ipcRenderer.invoke("textify:open"),
  save: (request) => ipcRenderer.invoke("textify:save", request),
  saveSettings: (settings) => ipcRenderer.invoke("textify:save-settings", settings),
  store: (settings, session) =>
    ipcRenderer.invoke("textify:store", settings, session),
  css: () => ipcRenderer.invoke("textify:css"),
  finish: () => ipcRenderer.invoke("textify:finish"),
  onFiles: (handler) =>
    ipcRenderer.on("textify:files", (_event, files) => handler(files)),
  onCommand: (handler) =>
    ipcRenderer.on("textify:command", (_event, command) => handler(command)),
};
if (location.pathname.endsWith("/settings.html")) {
  const preferences: Preferences = {
    get: () => ipcRenderer.invoke("preferences:get"),
    defaultCss: () => ipcRenderer.invoke("preferences:default-css"),
    imageStorage: (clean) => ipcRenderer.invoke("preferences:image-storage", clean),
    save: (settings, css) =>
      ipcRenderer.invoke("preferences:save", settings, css),
    folder: (current) => ipcRenderer.invoke("preferences:folder", current),
  };
  contextBridge.exposeInMainWorld("preferences", preferences);
} else {
  contextBridge.exposeInMainWorld("textify", api);
}
