// The preview's geometry, kept out of the view so it can be tested without GPUI.
// A scale of 1 is the picture's own pixels; the stage is in logical px, the
// same units image elements are laid out in.

export const clamp = (value, low, high) => {
  const result = Math.min(high, Math.max(low, value));
  return result === 0 ? 0 : result;
};

// Fit never enlarges a small picture: 100% is the button for that.
export function fitScale(imageWidth, imageHeight, stageWidth, stageHeight) {
  if (!(imageWidth > 0 && imageHeight > 0 && stageWidth > 0 && stageHeight > 0)) return 1;
  return Math.min(1, stageWidth / imageWidth, stageHeight / imageHeight);
}

// The picture must stay reachable after a drag or pointer zoom: its edge can
// reach the stage's edge, but no further. A picture smaller than the stage may
// be offset within the remaining margin so wheel zoom can keep its point.
export function clampPan(panX, panY, imageWidth, imageHeight, scale, stageWidth, stageHeight) {
  const maxX = Math.abs(imageWidth * scale - stageWidth) / 2;
  const maxY = Math.abs(imageHeight * scale - stageHeight) / 2;
  return { x: clamp(panX, -maxX, maxX), y: clamp(panY, -maxY, maxY) };
}

// Zooms about a point in the stage: the picture's pixel under it stays under
// it. `mx`/`my` are stage coordinates, not window ones.
export function zoomAround({ imageWidth, imageHeight, scale, panX, panY, stageWidth, stageHeight, mx, my, factor, min = 0.02, max = 16 }) {
  const next = clamp(scale * factor, min, max);
  const left = (stageWidth - imageWidth * scale) / 2 + panX;
  const top = (stageHeight - imageHeight * scale) / 2 + panY;
  const pictureX = (mx - left) / scale;
  const pictureY = (my - top) / scale;
  const nextLeft = mx - pictureX * next;
  const nextTop = my - pictureY * next;
  const pan = clampPan(
    nextLeft - (stageWidth - imageWidth * next) / 2,
    nextTop - (stageHeight - imageHeight * next) / 2,
    imageWidth,
    imageHeight,
    next,
    stageWidth,
    stageHeight,
  );
  return { scale: next, panX: pan.x, panY: pan.y };
}

// The +/- buttons and a double-click toggle zoom about the stage's centre.
export function zoomCenter({ imageWidth, imageHeight, scale, panX = 0, panY = 0, stageWidth, stageHeight, factor, min = 0.02, max = 16 }) {
  return zoomAround({
    imageWidth,
    imageHeight,
    scale,
    panX,
    panY,
    stageWidth,
    stageHeight,
    mx: stageWidth / 2,
    my: stageHeight / 2,
    factor,
    min,
    max,
  });
}

export function fitView(imageWidth, imageHeight, stageWidth, stageHeight) {
  return { mode: "fit", scale: fitScale(imageWidth, imageHeight, stageWidth, stageHeight), panX: 0, panY: 0 };
}

export function actualView() {
  return { mode: "actual", scale: 1, panX: 0, panY: 0 };
}
