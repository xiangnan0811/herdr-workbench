// Better Alerts: a system notification when an agent needs you, or finishes while you aren't
// looking at it, saying what it asked or how its reply began. Clicking one opens that agent and
// brings Herdr forward. On Linux it hands the notification to notify-send; on macOS to its own
// HerdrAlerts.app, or osascript until that's built. It draws nothing, so a layout runs it as an
// empty floating block, and it never runs a program from render.
import { View, div } from "gpui-kit";
import { agents, appHome, checking, exec, focused, hc, setBadge, terminals, window } from "herdr";
import { loadSettings, duration } from "./settings.js";
import { alert, escapeMarkup } from "./words.js";

// Preferences a person may change in the installed mod.json under `settings`.
const DEFAULT_SETTINGS = { alerts: { blocked: true, done: true, timeout: "120s", max: 4 } };

const BUSY = new Set(["working", "blocked"]);
const CHECK_MS = 500;
// How much of an agent's screen and history is read for its question or reply.
const SCREEN_LINES = 80;
const MAX_QUEUE = 32;
const MAX_ACTIVE = 8;
const MAX_TIMEOUT = 120_000;

// Linux. The timeout lives in notify-send itself, so the waiting child exits on a
// click, a close or the timeout. exec waits for that (bounded) child, which gives
// this mod a process it can count and queue; it is never left detached forever.
// $1 the title, $2 the body, $3 the agent.focus arguments, $4 timeout in ms.
const SCRIPT = `
action=$(notify-send -a Herdr -i herdr-app -A default=Open -t "$4" -- "$1" "$2")
[ "$action" = default ] || exit 0
herdr-app do agent.focus "$3"
command -v hyprctl >/dev/null || exit 0
hyprctl dispatch 'hl.dsp.focus({ window = "class:^(herdr-app)$" })' >/dev/null 2>&1 ||
  hyprctl dispatch focuswindow 'class:^(herdr-app)$' >/dev/null 2>&1
`;

// macOS. $1 HerdrAlerts.app, $2 the title, $3 the tab, $4 the message, $5 the agent.focus
// arguments. open returns once the app is launched, and macOS lets only an app it launched ask
// to post. Without the app, osascript posts the same words, with no icon and no click.
const MAC_SCRIPT = `
herdr=$(command -v herdr-app || true)
[ -d "$1" ] && exec open -g -n "$1" --args post "$2" "$3" "$4" "$5" "$herdr"
exec osascript -e 'on run argv' -e 'display notification (item 3 of argv) with title (item 1 of argv) subtitle (item 2 of argv)' -e 'end run' "$2" "$3" "$4"
`;

// You're looking at an agent when Herdr is the active window and its tab is the shown one.
function looking(agent) {
  if (!window()?.active) return false;
  return focused()?.tab === agent.tab;
}

class BetterAlerts extends View {
  init(_props, cx) {
    if (checking()) return;
    this.settings = DEFAULT_SETTINGS;
    this.warned = false;
    this.closed = false;
    this.queue = [];
    this.active = 0;
    this.lastPosted = new Map();
    this.postedSeq = 0;
    this.timeoutMs = 120_000;
    this.maxActive = 4;
    this.applySettings(DEFAULT_SETTINGS);
    this.platform = window()?.platform;
    if (this.platform !== "linux" && this.platform !== "macos") return;
    const current = agents();
    this.seen = new Map(current.map((a) => [a.address, a.status]));
    this.updateBadge(current, new Set(terminals().filter((t) => t?.parent).map((t) => t.address)));
    this.helper = `${appHome()}/mods/better-alerts/bin/HerdrAlerts.app`;
    cx.spawn(async (cx) => {
      const { settings, problems } = await loadSettings("better-alerts", DEFAULT_SETTINGS);
      this.settings = settings;
      this.applySettings(settings);
      for (const problem of problems) console.warn(`better-alerts mod.json settings: ${problem}`);
      cx.notify();
    });
    cx.timer.every(CHECK_MS, () => this.check());
  }

  applySettings(settings) {
    this.timeoutMs = Math.min(MAX_TIMEOUT, Math.max(5_000, duration(settings?.alerts?.timeout, 120_000)));
    this.maxActive = Math.min(MAX_ACTIVE, Math.max(1, Number(settings?.alerts?.max) || 4));
  }

  // Posts for each agent whose status changed since the last look, including a new agent's
  // first one. Agents already there when it starts count as seen, and a sub-agent posts
  // nothing, since its parent speaks for it.
  check() {
    const current = agents();
    const subAgents = new Set(terminals().filter((t) => t?.parent).map((t) => t.address));
    this.updateBadge(current, subAgents);
    const live = new Set();
    for (const a of current) {
      live.add(a.address);
      const before = this.seen.get(a.address);
      this.seen.set(a.address, a.status);
      if (before === a.status || subAgents.has(a.address)) continue;
      // Only needs-you and finished have a setting, so this also skips every other status.
      if (!this.settings.alerts[a.status]) continue;
      if (a.status === "done" && (!BUSY.has(before) || looking(a))) continue;
      this.post(a);
    }
    for (const address of this.seen.keys()) if (!live.has(address)) { this.seen.delete(address); this.lastPosted.delete(address); }
  }

  updateBadge(current, subAgents) {
    if (this.platform !== "macos") return;
    const blocked = current.filter((a) => a.status === "blocked" && !subAgents.has(a.address)).length;
    const badge = blocked ? String(blocked) : null;
    if (badge === this.badge) return;
    this.badge = badge;
    setBadge(badge);
  }

  // The agent's screen and recent history, or nothing when it can't be read.
  async screen(address) {
    try {
      const read = await hc(["read", address, "--lines", String(SCREEN_LINES)]);
      return read?.code === 0 ? read.stdout : "";
    } catch {
      return "";
    }
  }

  async post(agent) {
    // The event key includes the agent's status change time, so a re-render, a
    // reload or a duplicate timer cannot post the same event twice. A new event
    // for the same agent gets a new key and is still delivered.
    const event = `${agent.status}|${agent.since ?? "unknown"}|${agent.title ?? ""}`;
    if (this.lastPosted.get(agent.address) === event) return;
    this.lastPosted.set(agent.address, event);
    const said = alert(agent, await this.screen(agent.address));
    if (this.closed) return;
    // The screen read can take a moment; do not queue a notification whose
    // agent already moved on to another status or turn.
    const current = agents().find((a) => a.address === agent.address);
    if (!current || current.status !== agent.status || current.since !== agent.since) return;
    this.enqueue({
      said,
      target: JSON.stringify({ terminal: agent.address }),
      address: agent.address,
      status: agent.status,
      since: agent.since,
      priority: agent.status === "blocked" ? 0 : 1,
      seq: ++this.postedSeq,
    });
  }

  // Keep a bounded queue without throwing away a needs-you alert while a
  // finish alert can be dropped instead. If every slot is needs-you, the oldest
  // one goes; this is still bounded and never leaves a detached child.
  enqueue(item) {
    if (this.queue.length >= MAX_QUEUE) {
      const done = this.queue.findIndex((queued) => queued.status === "done");
      if (done >= 0) this.queue.splice(done, 1);
      else if (item.status !== "blocked") {
        if (!this.warned) console.warn(`better-alerts: notification queue full (${MAX_QUEUE}); dropping ${item.said.title}`);
        return;
      } else {
        this.queue.shift();
      }
    }
    this.queue.push(item);
    // Needs-you notifications go before queued finishes; FIFO within a class.
    this.queue.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
    this.drain();
  }

  stale(item) {
    const current = agents().find((a) => a.address === item.address);
    return !current || current.status !== item.status || current.since !== item.since;
  }

  drain() {
    while (!this.closed && this.active < this.maxActive && this.queue.length > 0) {
      const item = this.queue.shift();
      // A queued finish may be superseded by another turn while it waits.
      if (this.stale(item)) continue;
      this.active++;
      this.send(item).finally(() => {
        this.active--;
        this.drain();
      });
    }
  }

  async send({ said, target }) {
    const args = this.platform === "macos"
      ? ["-c", MAC_SCRIPT, "sh", this.helper, said.title, said.tab, said.message, target]
      : ["-c", SCRIPT, "sh", said.title, escapeMarkup(said.body), target, String(this.timeoutMs)];
    try {
      const result = await exec("sh", args, { timeout: this.timeoutMs + 5_000 });
      if (result.code !== 0 && !this.warned) {
        this.warned = true;
        console.warn(`better-alerts: notify-send exited ${result.code}: ${(result.stderr || "").trim()}`);
      }
    } catch (error) {
      if (this.warned) return;
      this.warned = true;
      console.warn(`better-alerts: couldn't post a notification: ${error}`);
    }
  }

  close() {
    this.closed = true;
    this.queue.length = 0;
  }

  render() {
    return div();
  }
}

export default BetterAlerts;
