// A picture over the workbench: a terminal's kitty image, or an image file from
// Files or a Ctrl-click. The terminal's full upload is used, never a placement's
// on-screen size or a screenshot.
import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import * as herdr from "herdr";
import { stringsFor } from "./i18n.js";
import { actualView, clampPan, fitView, zoomAround, zoomCenter } from "./model.js";

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 16;
const WHEEL_STEP = 0.0015;
const BUTTON_STEP = 1.25;
const SUPPORTED = "PNG, JPEG, WebP, GIF, BMP";

const baseName = (path, fallback) => String(path ?? "").replace(/[/\\]+$/, "").split(/[/\\]/).pop() || fallback;
const zoom = () => {
  const z = Number(herdr.settings?.()?.zoom);
  return z > 0 ? z : 1;
};

function ActionButton({ id, label, tip, onClick, disabled = false, active = false, wide = false }) {
  const t = herdr.theme();
  return div()
    .id(id)
    .h(26)
    .flex_none()
    .when(wide, (el) => el.px(8))
    .when(!wide, (el) => el.w(28))
    .flex()
    .items_center()
    .justify_center()
    .rounded(6)
    .text_size(wide ? 12 : 15)
    .text_color(active ? t.foreground : t.dim)
    .when(active, (el) => el.bg(t.selected))
    .accessibility_label(tip ?? label)
    .tooltip(tip ?? label)
    .when(!disabled, (el) =>
      el
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          onClick(cx);
        }),
    )
    .when(disabled, (el) => el.opacity(0.35))
    .child(label);
}

export default class ImagePreview extends View {
  init(_props, cx) {
    this.p = herdr.props() ?? {};
    this.s = stringsFor(this.p.language);
    this.path = null;
    this.width = Number(this.p.width) || 0;
    this.height = Number(this.p.height) || 0;
    this.stageWidth = 0;
    this.stageHeight = 0;
    this.scale = 1;
    this.panX = 0;
    this.panY = 0;
    this.mode = "fit";
    this.loading = true;
    this.error = null;
    this.drag = null;
    this.closed = false;
    this.request = 0;
    this.uid = String(this.p.overlay ?? "image-preview");
    // The overlay frame also handles Esc, but a click inside can move the
    // keyboard; keeping a focus handle here makes Esc reliable after zooming.
    this.keys = cx.focus_handle();
    this.keys.focus();
    this.load(cx);
  }

  // Reading through Herdr keeps the pixels the terminal already decoded and
  // written copies are reused by content; closing the overlay drops the view.
  load(cx) {
    const request = ++this.request;
    const p = this.p;
    const fail = (message) => {
      if (this.closed || request !== this.request) return;
      this.loading = false;
      this.error = message;
      cx.notify();
    };
    const show = (info) => {
      if (this.closed || request !== this.request) return;
      if (!info?.path || !(info.width > 0) || !(info.height > 0)) return fail(this.s.unavailable);
      this.path = info.path;
      this.width = info.width;
      this.height = info.height;
      this.loading = false;
      this.error = null;
      this.setView(fitView(this.width, this.height, this.stageWidth, this.stageHeight));
      cx.notify();
    };
    if (p.mode === "terminal") {
      if (typeof herdr.terminalImageFile !== "function") return fail(this.s.noTerminalApi);
      cx.spawn(async (cx) => {
        try {
          show(await herdr.terminalImageFile(p.pane, p.image, p.generation));
        } catch (error) {
          fail(this.s.terminalReadFailed(error?.message ?? error));
        }
        if (!this.closed) cx.notify();
      });
    } else if (p.path) {
      if (p.on) return fail(this.s.remoteUnavailable);
      if (typeof herdr.imageFile !== "function") return fail(this.s.noFileApi);
      cx.spawn(async (cx) => {
        try {
          const info = await herdr.imageFile(p.path, { on: p.on ?? null });
          if (!info) fail(this.s.unsupportedFormat(SUPPORTED));
          else show(info);
        } catch (error) {
          fail(this.s.fileReadFailed(error?.message ?? error));
        }
        if (!this.closed) cx.notify();
      });
    } else {
      fail(this.s.noImage);
    }
  }

  close(cx) {
    this.closed = true;
    this.request++;
    this.path = null;
    this.drag = null;
  }

  setView(view) {
    this.mode = view.mode;
    this.scale = view.scale;
    this.panX = view.panX;
    this.panY = view.panY;
    this.clamp();
  }

  clamp() {
    const pan = clampPan(this.panX, this.panY, this.width, this.height, this.scale, this.stageWidth, this.stageHeight);
    this.panX = pan.x;
    this.panY = pan.y;
  }

  fit() {
    this.setView(fitView(this.width, this.height, this.stageWidth, this.stageHeight));
  }

  actual() {
    this.setView(actualView());
  }

  toggle() {
    if (this.mode === "fit") this.actual();
    else this.fit();
  }

  zoom(factor, mx = this.stageWidth / 2, my = this.stageHeight / 2) {
    const view = zoomAround({
      imageWidth: this.width,
      imageHeight: this.height,
      scale: this.scale,
      panX: this.panX,
      panY: this.panY,
      stageWidth: this.stageWidth,
      stageHeight: this.stageHeight,
      mx,
      my,
      factor,
      min: MIN_ZOOM,
      max: MAX_ZOOM,
    });
    this.mode = "manual";
    this.scale = view.scale;
    this.panX = view.panX;
    this.panY = view.panY;
  }

  step(factor) {
    const view = zoomCenter({
      imageWidth: this.width,
      imageHeight: this.height,
      scale: this.scale,
      panX: this.panX,
      panY: this.panY,
      stageWidth: this.stageWidth,
      stageHeight: this.stageHeight,
      factor,
      min: MIN_ZOOM,
      max: MAX_ZOOM,
    });
    this.mode = "manual";
    this.scale = view.scale;
    this.panX = view.panX;
    this.panY = view.panY;
  }

  resized(width, height, cx) {
    if (!(width > 0 && height > 0)) return;
    this.stageWidth = width;
    this.stageHeight = height;
    if (this.mode === "fit") this.fit();
    else this.clamp();
    cx.notify();
  }

  title() {
    if (this.p.mode === "terminal") return this.s.terminalTitle;
    return baseName(this.p.path, this.s.fallbackName);
  }

  stage() {
    const t = herdr.theme();
    const left = (this.stageWidth - this.width * this.scale) / 2 + this.panX;
    const top = (this.stageHeight - this.height * this.scale) / 2 + this.panY;
    const shown = this.width > 0 && this.height > 0 && this.stageWidth > 0 && this.stageHeight > 0;
    return v_flex()
      .id(`${this.uid}-stage`)
      .relative()
      .flex_1()
      .min_w(0)
      .min_h(0)
      .overflow_hidden()
      .bg(t.canvas)
      .on_size_change((size, cx) => {
        const z = zoom();
        this.resized(size.width / z, size.height / z, cx);
      })
      .on_scroll_wheel((event, cx) => {
        cx.stop_propagation();
        const delta = event.delta?.y || 0;
        if (!shown || !delta) return;
        const z = zoom();
        const local = event.local_position
          ? { x: event.local_position.x / z, y: event.local_position.y / z }
          : { x: this.stageWidth / 2, y: this.stageHeight / 2 };
        // GPUI reports an upward wheel as positive; magnify on positive delta.
        this.zoom(Math.exp(delta * WHEEL_STEP), local.x, local.y);
        cx.notify();
      })
      .on_mouse_down("left", (event, cx) => {
        if (!shown) return;
        if (event.click_count === 2) {
          this.drag = null;
          this.toggle();
          cx.stop_propagation();
          cx.notify();
          return;
        }
        // A small picture can be offset by pointer zoom; allow dragging it back.
        const pannableX = this.width * this.scale > this.stageWidth || Math.abs(this.panX) > 0.5;
        const pannableY = this.height * this.scale > this.stageHeight || Math.abs(this.panY) > 0.5;
        if (!pannableX && !pannableY) return;
        const z = zoom();
        this.drag = { x: event.position.x / z, y: event.position.y / z, panX: this.panX, panY: this.panY };
        cx.stop_propagation();
      })
      .on_window_mouse_move((event, cx) => {
        if (!this.drag) return;
        if (event.pressed_button !== "left") {
          this.drag = null;
          return;
        }
        const z = zoom();
        this.mode = "manual";
        this.panX = this.drag.panX + event.position.x / z - this.drag.x;
        this.panY = this.drag.panY + event.position.y / z - this.drag.y;
        this.clamp();
        cx.notify();
      })
      .on_window_mouse_up("left", (_event, cx) => {
        if (!this.drag) return;
        this.drag = null;
        cx.notify();
      })
      .when(shown && this.path, (el) =>
        el.child(
          image(this.path)
            .absolute()
            .left(left)
            .top(top)
            .w(this.width * this.scale)
            .h(this.height * this.scale),
        ),
      )
      .when(this.loading, (el) =>
        el.child(
          div()
            .absolute()
            .inset_0()
            .flex()
            .items_center()
            .justify_center()
            .text_size(12)
            .text_color(t.dim)
            .child(this.s.loading),
        ),
      )
      .when(Boolean(this.error), (el) =>
        el.child(
          v_flex()
            .absolute()
            .inset_0()
            .p(24)
            .gap(6)
            .items_center()
            .justify_center()
            .child(div().text_size(13).font_medium().child(this.s.errorHeading))
            .child(div().max_w(520).text_size(12).text_color(t.dim).child(this.error)),
        ),
      );
  }

  header() {
    const t = herdr.theme();
    const percent = Math.round(this.scale * 100);
    const size = this.width > 0 && this.height > 0 ? `${this.width} × ${this.height} px` : "";
    const shown = Boolean(this.path) && !this.error;
    return h_flex()
      .id(`${this.uid}-header`)
      .h(44)
      .flex_none()
      .px(12)
      .gap(8)
      .items_center()
      .border_b(1)
      .border_color(t.border)
      .child(div().flex_none().text_size(13).font_medium().child(this.title()))
      .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim).child(shown && size ? `${size}  ·  ${percent}%` : size))
      .child(
        ActionButton({
          id: `${this.uid}-fit`,
          label: this.s.fit,
          tip: this.s.fitTip,
          wide: true,
          active: this.mode === "fit",
          disabled: !shown,
          onClick: (cx) => {
            this.fit();
            cx.notify();
          },
        }),
      )
      .child(
        ActionButton({
          id: `${this.uid}-actual`,
          label: "1:1",
          tip: this.s.actualTip,
          wide: true,
          active: this.mode === "actual",
          disabled: !shown,
          onClick: (cx) => {
            this.actual();
            cx.notify();
          },
        }),
      )
      .child(
        ActionButton({
          id: `${this.uid}-out`,
          label: "−",
          tip: this.s.zoomOutTip,
          disabled: !shown,
          onClick: (cx) => {
            this.step(1 / BUTTON_STEP);
            cx.notify();
          },
        }),
      )
      .child(
        ActionButton({
          id: `${this.uid}-in`,
          label: "+",
          tip: this.s.zoomInTip,
          disabled: !shown,
          onClick: (cx) => {
            this.step(BUTTON_STEP);
            cx.notify();
          },
        }),
      )
      .child(
        ActionButton({
          id: `${this.uid}-close`,
          label: "×",
          tip: this.s.closeTip,
          wide: true,
          onClick: () => herdr.closeOverlay(this.p.overlay),
        }),
      );
  }

  render() {
    const t = herdr.theme();
    return v_flex()
      .id(this.uid)
      .size_full()
      .min_w(0)
      .min_h(0)
      .overflow_hidden()
      .bg(t.popover)
      .text_color(t.foreground)
      .text_size(13)
      .rounded(12)
      .border_1()
      .border_color(t.border)
      .track_focus(this.keys)
      .on_key_down((event, cx) => {
        if (event.key !== "escape") return;
        cx.stop_propagation();
        herdr.closeOverlay(this.p.overlay);
      })
      .child(this.header())
      .child(this.stage())
      .child(
        h_flex()
          .h(26)
          .flex_none()
          .px(12)
          .items_center()
          .border_t(1)
          .border_color(t.border)
          .text_size(10.5)
          .text_color(t.dim)
          .child(this.s.footerHint),
      );
  }
}
