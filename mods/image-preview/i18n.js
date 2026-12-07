// Minimal two-language text selection for Image Preview. The public default
// is English; pass `{"language":"zh-CN"}` in props for Simplified Chinese.

const SUPPORTED = new Set(["en", "zh-CN"]);
const ALIASES = new Map([["zh", "zh-CN"]]);

export function normalizeLanguage(value) {
  const language = ALIASES.get(value) ?? value;
  return SUPPORTED.has(language) ? language : "en";
}

const EN = {
  fallbackName: "Image",
  terminalTitle: "Terminal image",
  loading: "Loading image…",
  errorHeading: "Cannot preview this image",
  unavailable: "Image data is unavailable.",
  noTerminalApi: "This Herdr build does not support terminal image preview. Upgrade to a build with Image Preview.",
  terminalReadFailed: (err) => `Cannot read terminal image: ${err}`,
  remoteUnavailable: "Images on another machine cannot be previewed here. Open it on that machine.",
  noFileApi: "This Herdr build does not support image file preview.",
  unsupportedFormat: (formats) => `Unsupported image format (supported: ${formats}).`,
  fileReadFailed: (err) => `Cannot read image: ${err}`,
  noImage: "No image to display.",
  fit: "Fit",
  fitTip: "Fit to window",
  actualTip: "Actual pixel size (100%)",
  zoomOutTip: "Zoom out",
  zoomInTip: "Zoom in",
  closeTip: "Close (Esc)",
  footerHint: "Wheel to zoom · Drag to pan · Double-click Fit/1:1 · Esc to close",
};

const ZH_CN = {
  fallbackName: "图片",
  terminalTitle: "终端图片",
  loading: "正在载入图片…",
  errorHeading: "无法预览这张图片",
  unavailable: "图片数据不可用。",
  noTerminalApi: "当前 Herdr 版本不支持终端图片预览。请升级到带图片预览的版本。",
  terminalReadFailed: (err) => `无法读取终端图片：${err}`,
  remoteUnavailable: "另一台机器上的图片无法在此预览，请在该机器上打开。",
  noFileApi: "当前 Herdr 版本不支持图片文件预览。",
  unsupportedFormat: (formats) => `不支持的图片格式（支持 ${formats}）。`,
  fileReadFailed: (err) => `无法读取图片：${err}`,
  noImage: "没有可显示的图片。",
  fit: "适应",
  fitTip: "适应窗口（Fit）",
  actualTip: "原始像素尺寸（100%）",
  zoomOutTip: "缩小",
  zoomInTip: "放大",
  closeTip: "关闭（Esc）",
  footerHint: "滚轮缩放 · 拖动移动 · 双击切换适应/1:1 · Esc 关闭",
};

export function stringsFor(language) {
  return normalizeLanguage(language) === "zh-CN" ? ZH_CN : EN;
}
