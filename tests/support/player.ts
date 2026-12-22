/**
 * Stands in for YouTube's player in the browser tests, which never reach YouTube. It answers through postMessage as
 * the real one did on 2026-12-22: silent until it is told to play, a new song by its name first, then its states. It
 * keeps every command it gets in `window.received`, the song it has in `window.song`, and counts the calls to listen
 * in `window.calls`. A test calls its hooks to make it report: tick, end, moveOn, fail, skip, leave, quiet and report.
 */
export interface StandInOptions {
  /** Does not start a song the first time it is told to, as in Safari when the press is over by then. */
  readonly hold?: boolean;
  /** Songs that may not play on other sites, by video id. */
  readonly refuses?: readonly string[];
  /** Never answers at all. */
  readonly silent?: boolean;
  /** Starts with the sound off. */
  readonly muted?: boolean;
  /** Seconds in each song, by video id. Any other song is 200 seconds long. */
  readonly durations?: Readonly<Record<string, number>>;
  /** The volume it reports after it was asked for n. */
  readonly answer?: (n: number) => number;
  /** Reports a seek or a volume this many milliseconds late, as a slow player would. */
  readonly slow?: number;
  /** Is not listening yet for its first few calls, so it answers only a later one. */
  readonly deaf?: number;
  /** Forgets every request for reports made before it answered, as a player that was not ready for them. */
  readonly forgets?: boolean;
  /** Sends a message that is not JSON as soon as it loads. */
  readonly junk?: boolean;
}

/** What a test reads back from the stand-in: each command, with the type of each argument. */
export interface Received {
  readonly func: string;
  readonly args: readonly unknown[];
  readonly types: readonly string[];
}

export function standIn(options: StandInOptions = {}): string {
  const { hold = false, silent = false, muted = false, durations = {}, refuses = [] } = options;
  const { slow = 0, deaf = 0, forgets = false, junk = false } = options;
  const settings = JSON.stringify({
    ...{ hold, silent, muted, durations, refuses },
    ...{ slow, deaf, forgets, junk },
  });
  const answer = (options.answer ?? ((n: number) => n)).toString();
  return `<!doctype html><body style="margin:0;background:#000;color:#fff">stand-in player
<button type="button">a key inside the player</button><script>
const options = ${settings};
const answer = ${answer};
const asked = new Set();
window.received = [];
window.calls = 0;
window.song = location.pathname.split('/').pop();
let time = 0;
// It was told to play the song it has.
let told = false;
// It has played. In Safari one that was given another song before that never plays (state 3 for good).
let sounded = false;
let stuck = false;
let volume = 80;
let muted = options.muted;
let begun = false;
let quiet = false;
const post = (message) => parent.postMessage(JSON.stringify(message), '*');
const info = (data) => post({ event: 'infoDelivery', info: data });
const length = (video) => options.durations[video] ?? 200;
// Like the real player, it sends changes and errors only to a page that asked for them.
const tell = (event, value) => asked.has(event) && post({ event, info: value });
const later = (report) => (options.slow ? setTimeout(report, options.slow) : report());
if (options.junk) parent.postMessage('not json', '*');
const about = () => ({ videoData: { video_id: window.song }, duration: length(window.song) });
const become = (next) => {
  if (next === 1) sounded = true;
  info({ playerState: next });
  tell('onStateChange', next);
};
// A state with the song it is about.
const name = (next) => {
  info({ ...about(), playerState: next, currentTime: (time = 0) });
  tell('onStateChange', next);
};
const refused = () => options.refuses.includes(window.song) && (tell('onError', 150), true);
const play = () => {
  // It has said why it cannot play this one, and does not say it again.
  if (options.refuses.includes(window.song)) return;
  if (stuck) return name(3);
  if (told) return become(1);
  told = true;
  name(3);
  options.hold ? name(-1) : become(1);
};
const cue = (video) => {
  stuck = !sounded;
  window.song = video;
  told = false;
  name(-1);
  refused() || become(5);
};
const load = (video) => {
  // A last word about the song before, then "paused", which nobody asked for.
  info({ currentTime: time });
  window.song = video;
  told = true;
  name(3);
  if (refused()) return;
  become(2);
  name(-1);
  options.hold || (name(3), become(1));
};
addEventListener('message', (event) => {
  let data;
  try { data = JSON.parse(event.data); } catch { return; }
  if (data.event === 'listening') {
    window.calls += 1;
    if (begun || options.silent || window.calls <= options.deaf) return;
    begun = true;
    post({ event: 'initialDelivery', info: { ...about(), playerState: 5, currentTime: 0, volume, muted } });
    post({ event: 'onReady' });
    // It finds out about its song a moment later.
    setTimeout(refused, 50);
    return;
  }
  if (data.event !== 'command') return;
  const args = data.args ?? [];
  window.received.push({ func: data.func, args, types: args.map((arg) => typeof arg) });
  if (data.func === 'addEventListener') return (begun || !options.forgets) && asked.add(args[0]);
  if (options.silent || quiet) return;
  if (data.func === 'playVideo') play();
  if (data.func === 'cueVideoById') cue(args[0]);
  if (data.func === 'loadVideoById') load(args[0]);
  if (data.func === 'pauseVideo') become(2);
  if (data.func === 'seekTo' && typeof args[0] === 'number') later(() => info({ currentTime: (time = args[0]) }));
  if (data.func === 'setVolume' && typeof args[0] === 'number') later(() => info({ volume: (volume = answer(args[0])) }));
  if (data.func === 'mute') info({ muted: (muted = true) });
  if (data.func === 'unMute') info({ muted: (muted = false) });
});
window.tick = (at, duration) => info({ currentTime: (time = at), ...(duration === undefined ? {} : { duration }) });
window.end = () => become(0);
// It has another song without being told, and plays it.
window.moveOn = (video) => {
  window.song = video;
  name(1);
};
window.fail = (code = 150) => tell('onError', code);
// It has another song without being told, and does not play it.
window.skip = (video) => info({ videoData: { video_id: (window.song = video) }, playerState: -1 });
window.leave = () => (location.href = 'https://elsewhere.example/');
window.quiet = () => (quiet = true);
window.report = (data) => info(data);
</script>`;
}

/** A report that would change the list, the time, the volume and the sound, were it believed. */
export const lies = (video: string) => ({
  videoData: { video_id: video },
  playerState: 1,
  currentTime: 50,
  volume: 10,
  muted: true,
});

/** A page at another address, in the window's own frame, that claims to be the player. */
export const elsewhere = (video: string) =>
  `<!doctype html><script>parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: ${JSON.stringify(lies(video))} }), '*');</script>`;
