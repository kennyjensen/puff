import { startEngine, attachScreen, keys } from "./engine.js";
const $ = (id) => document.getElementById(id);
const screen = $("screen"),
  circuit = $("circuit"),
  status = $("status");
const controls = document.querySelectorAll(
  ".toolbar button, select, .keybar button",
);
const held = new Set();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let engine,
  busy = false,
  sweeping = false,
  active = circuit.value,
  uploaded = [],
  exportNumber = 0;
function lock(value) {
  busy = value;
  for (const element of controls) element.disabled = value || sweeping;
}
function releaseKeys() {
  for (const key of held) engine?.sendKeyEvent(key, false);
  held.clear();
}
async function key(code, ...modifiers) {
  for (const mod of modifiers) engine.sendKeyEvent(mod, true);
  engine.sendKeyEvent(code, true);
  await wait(35);
  engine.sendKeyEvent(code, false);
  for (const mod of modifiers.reverse()) engine.sendKeyEvent(mod, false);
  await wait(35);
}
async function launch(name, files = uploaded) {
  releaseKeys();
  sweeping = false;
  lock(true);
  $("restart").hidden = true;
  status.textContent = "Starting " + name + "…";
  try {
    const old = engine;
    engine = null;
    if (old) await old.exit();
    engine = await startEngine(name, files);
    const current = engine;
    attachScreen(current, screen, (running) => {
      if (engine !== current || sweeping === running) return;
      sweeping = running;
      lock(busy);
      status.textContent = running
        ? "Analyzing · press H to halt"
        : active.toUpperCase();
    });
    current.events().onExit(() => {
      if (engine !== current) return;
      engine = null;
      lock(true);
      circuit.disabled = false;
      $("open").disabled = false;
      $("restart").hidden = false;
      status.textContent = "PUFF closed.";
    });
    active = name;
    uploaded = files;
    circuit.value = files.length ? "@import" : name;
    // PUFF waits for a key on its title screen before entering the design.
    await wait(600);
    if (engine !== current) return;
    if (name === "setup.puf") await key(keys.Enter);
    status.textContent = name.toUpperCase();
    lock(false);
    screen.focus();
  } catch (e) {
    status.textContent = e.message;
    lock(true);
    $("restart").hidden = false;
    $("open").disabled = false;
    circuit.disabled = false;
  }
}
function mayReplace() {
  return (
    !engine ||
    confirm("Open another circuit? Export any edits you want to keep first.")
  );
}
$("open").onclick = () => $("upload").click();
$("upload").onchange = async (event) => {
  const selection = [...event.target.files];
  event.target.value = "";
  const designs = selection.filter((f) => /\.puf$/i.test(f.name));
  if (
    designs.length !== 1 ||
    selection.some((f) => !/^[a-z\d_-]{1,8}\.(puf|dev)$/i.test(f.name))
  ) {
    status.textContent =
      "Choose one .puf and optional .dev files with DOS names (1–8 letters, digits, - or _).";
    return;
  }
  if (!mayReplace()) return;
  try {
    const files = await Promise.all(
      selection.map(async (f) => [
        f.name.toLowerCase(),
        new Uint8Array(await f.arrayBuffer()),
      ]),
    );
    // Use a separate option so importing bpf.puf cannot replace the built-in example.
    const name = designs[0].name.toLowerCase();
    circuit.querySelector("[data-import]")?.remove();
    const opt = new Option(name + " (opened)", "@import");
    opt.dataset.import = "";
    circuit.add(opt);
    imported = { name, files };
    await launch(name, files);
  } catch (e) {
    status.textContent = e.message;
  }
};
let imported;
circuit.onchange = () => {
  const selected = circuit.value;
  circuit.value = uploaded.length ? "@import" : active;
  if (!mayReplace()) return;
  if (selected === "@import") launch(imported.name, imported.files);
  else launch(selected, []);
};
$("restart").onclick = () => launch(active, uploaded);
screen.onkeydown = (event) => {
  if (busy || !engine || event.metaKey) return;
  const code = keys[event.code];
  if (code === undefined) return;
  event.preventDefault();
  if (!held.has(code)) {
    held.add(code);
    engine.sendKeyEvent(code, true);
  }
};
screen.onkeyup = (event) => {
  const code = keys[event.code];
  if (!held.delete(code)) return;
  event.preventDefault();
  engine?.sendKeyEvent(code, false);
};
screen.onblur = releaseKeys;
window.addEventListener("blur", releaseKeys);
for (const button of document.querySelectorAll("[data-key]")) {
  button.onclick = () => {
    engine.simulateKeyPress(keys[button.dataset.key]);
    screen.focus();
  };
}
$("analyze").onclick = async () => {
  lock(true);
  try {
    await key(keys.F2);
    await key(keys.KeyP);
    // PUFF redraws the chart before announcing a sweep. Keep export from
    // sending keys during that redraw. Invalid circuits instead show a message.
    const deadline = performance.now() + 4000;
    while (!sweeping && engine && performance.now() < deadline) await wait(40);
  } finally {
    lock(false);
    screen.focus();
  }
};
$("save").onclick = async () => {
  lock(true);
  releaseKeys();
  try {
    // A new DOS filename ensures polling cannot mistake an old save for new output.
    const existing = new Set(
      (await engine.fsTree()).nodes.map((node) => node.name.toLowerCase()),
    );
    let short;
    do {
      short = "w" + (++exportNumber).toString(36).padStart(7, "0");
    } while (existing.has(short + ".puf"));
    await key(keys.F2);
    await key(keys.KeyS, keys.ControlLeft);
    for (const c of short) await key(c.toUpperCase().charCodeAt(0));
    await key(keys.Enter);
    let data;
    for (let attempt = 0; attempt < 30; attempt++) {
      const tree = await engine.fsTree();
      const file = tree.nodes.find(
        (n) => n.name.toLowerCase() === short + ".puf" && n.size > 0,
      );
      if (file) {
        data = await engine.fsReadFile(file.name);
        break;
      }
      await wait(100);
    }
    if (!data)
      throw Error(
        "Export did not finish. Close any PUFF prompt and try again.",
      );
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/octet-stream" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = active;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = "Exported " + active;
  } catch (e) {
    status.textContent = e.message;
  } finally {
    lock(false);
    screen.focus();
  }
};
launch(active, []);
