// Keyboard values are js-dos's physical (US layout) key identifiers.
export const keys = {
  Escape: 256,
  Enter: 257,
  Tab: 258,
  Backspace: 259,
  Insert: 260,
  Delete: 261,
  ArrowRight: 262,
  ArrowLeft: 263,
  ArrowDown: 264,
  ArrowUp: 265,
  PageUp: 266,
  PageDown: 267,
  Home: 268,
  End: 269,
  CapsLock: 280,
  ShiftLeft: 340,
  ControlLeft: 341,
  AltLeft: 342,
  ShiftRight: 344,
  ControlRight: 345,
  AltRight: 346,
  Space: 32,
  Quote: 39,
  Comma: 44,
  Minus: 45,
  Period: 46,
  Slash: 47,
  Semicolon: 59,
  Equal: 61,
  BracketLeft: 91,
  Backslash: 92,
  BracketRight: 93,
  Backquote: 96,
  IntlBackslash: 348,
  NumpadDecimal: 330,
  NumpadDivide: 331,
  NumpadMultiply: 332,
  NumpadSubtract: 333,
  NumpadAdd: 334,
  NumpadEnter: 335,
};
for (let i = 0; i < 26; i++) keys["Key" + String.fromCharCode(65 + i)] = 65 + i;
for (let i = 0; i < 10; i++) {
  keys["Digit" + i] = 48 + i;
  keys["Numpad" + i] = 320 + i;
}
for (let i = 1; i <= 12; i++) keys["F" + i] = 289 + i;

const assets = [
  "runtime/puff.exe",
  "runtime/puff.ovr",
  ..."setup.puf bpf.puf amp.puf chebylc.puf fhx04.dev da.dev vm.dev cs.dev vs.dev op.dev vmeter.dev vsource.dev"
    .split(" ")
    .map((n) => "circuits/" + n),
];
async function readAsset(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error("Could not load " + url);
  return [url.split("/").pop(), new Uint8Array(await response.arrayBuffer())];
}
let base;
export async function startEngine(filename, files = []) {
  if (!/^[a-z0-9_-]{1,8}\.puf$/i.test(filename))
    throw Error("Invalid DOS circuit name");
  globalThis.emulators.pathPrefix = new URL("runtime/", document.baseURI).href;
  base ??= Promise.all(assets.map(readAsset)).catch((e) => {
    base = undefined;
    throw e;
  });
  const disk = new Map(await base);
  for (const [name, data] of files) disk.set(name.toLowerCase(), data);
  const config =
    "[cpu]\ncore=normal\ncycles=40000\n[mixer]\nnosound=true\n[autoexec]\nmount c .\nc:\npuff " +
    filename.slice(0, -4) +
    "\nexit\n";
  return globalThis.emulators.dosboxWorker([
    { dosboxConf: config, jsdosConf: { version: "8.5.3" } },
    ...Array.from(disk, ([path, contents]) => ({
      path,
      contents: contents.slice(),
    })),
  ]);
}
// The unmodified DOS program exposes sweep progress through its VGA display.
// Match the first two ROM glyphs of "Press h to halt" in its message window.
// Compare against the surrounding background so F5 palette changes still work.
const sweepPromptRows = [
  0xfc00, 0x6600, 0x6600, 0x66dc, 0x7c76, 0x6066, 0x6060, 0x6060, 0xf0f0,
];
function sweepInProgress(pixels) {
  if (pixels.width !== 640 || pixels.height !== 480) return false;
  const data = new Uint32Array(pixels.data.buffer);
  const background = data[155 * pixels.width + 16];
  return sweepPromptRows.every((expected, row) => {
    const offset = (156 + row) * pixels.width + 16;
    let bits = 0;
    for (let col = 0; col < 16; col++)
      bits = (bits << 1) | Number(data[offset + col] !== background);
    return bits === expected;
  });
}
export function attachScreen(ci, canvas, onSweep) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let pixels;
  function resize(w, h) {
    if (!w || !h) return;
    canvas.width = w;
    canvas.height = h;
    pixels = ctx.createImageData(w, h);
    pixels.data.fill(255);
  }
  resize(ci.width(), ci.height());
  ci.events().onFrameSize(resize);
  ci.events().onFrame((rgb, rgba) => {
    if (!pixels) return;
    if (rgba) pixels.data.set(rgba);
    else if (rgb) {
      for (let src = 0, dst = 0; src < rgb.length; src += 3, dst += 4) {
        pixels.data[dst] = rgb[src];
        pixels.data[dst + 1] = rgb[src + 1];
        pixels.data[dst + 2] = rgb[src + 2];
      }
    }
    ctx.putImageData(pixels, 0, 0);
    onSweep(sweepInProgress(pixels));
  });
}
