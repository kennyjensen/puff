import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { test } from "node:test";
import { chromium } from "playwright-core";

// Delete all prior results before running the actual UI, so a cached plot can never pass.
function sweep(text) {
  const section = text.match(/^\\s[^\n]*\n([^\\]+)/m);
  assert.ok(section, "PUFF must export a newly computed sweep");
  const [header, ...rows] = section[1].trim().split(/\r?\n/);
  return {
    columns: header.trim().split(/\s+/),
    rows: rows.map((r) => r.trim().split(/\s+/).map(Number)),
  };
}

test("browser calculations match the original PUFF examples", async (t) => {
  const root = new URL("../dist/", import.meta.url);
  const server = spawn(
    "python3",
    ["-u", "-m", "http.server", "0", "--bind", "127.0.0.1"],
    { cwd: root },
  );
  t.after(() => server.kill());
  const [banner] = await once(server.stdout, "data");
  const port = banner.toString().match(/port (\d+)/)[1];
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.on("dialog", (d) => d.accept());
  await page.goto("http://127.0.0.1:" + port);
  await page.waitForFunction(
    () =>
      !document.querySelector("#save").disabled &&
      document.querySelector("#status").textContent === "BPF.PUF",
  );
  for (const name of ["bpf", "chebylc", "amp"]) {
    await t.test(name, async () => {
      const circuit = await readFile(
        new URL("circuits/" + name + ".puf", root),
        "latin1",
      );
      const input = circuit.replace(/^\\s[\s\S]*?(?=^\\c)/m, "");
      assert.ok(!input.includes("\\s{"));
      await page
        .locator("#upload")
        .setInputFiles({
          name: "test.puf",
          mimeType: "application/octet-stream",
          buffer: Buffer.from(input, "latin1"),
        });
      await page.waitForFunction(
        () =>
          document.querySelector("#status").textContent === "TEST.PUF" &&
          !document.querySelector("#save").disabled,
      );
      await page.click("#analyze");
      // DOS PUFF can interrupt a running sweep on keyboard input. Wait for its final frame.
      await page.waitForFunction(
        () => !document.querySelector("#analyze").disabled,
      );
      const download = page.waitForEvent("download", { timeout: 15000 });
      await page.click("#save");
      const file = await download;
      assert.equal(file.suggestedFilename(), "test.puf");
      const result = sweep(await readFile(await file.path(), "latin1"));
      const reference = sweep(circuit);
      assert.deepEqual(result.columns, reference.columns);
      assert.equal(result.rows.length, reference.rows.length);
      for (let i = 0; i < reference.rows.length; i++) {
        assert.equal(result.rows[i].length, reference.rows[i].length);
        result.rows[i].forEach((value, j) => {
          const expected = reference.rows[i][j];
          // At DC the amplifier's forward/reverse gains are at the numerical floor.
          const tolerance =
            name === "amp" && i === 0 && (j === 3 || j === 5) ? 1e-12 : 0;
          assert.ok(
            Math.abs(value - expected) <= tolerance,
            name +
              " row " +
              i +
              " column " +
              j +
              ": " +
              value +
              " vs " +
              expected,
          );
        });
      }
    });
  }
  await t.test(
    "draw a series resistor using the PUFF keyboard editor",
    async () => {
      await page.selectOption("#circuit", "setup.puf");
      await page.waitForFunction(
        () => document.querySelector("#status").textContent === "SETUP.PUF",
      );
      await page.click('[data-key="F3"]');
      await page.keyboard.type("lumped 1z", { delay: 65 });
      await page.click('[data-key="F1"]');
      for (const key of ["1", "a", "ArrowRight", "2"])
        await page.keyboard.press(key, { delay: 65 });
      await page.click("#analyze");
      const pending = page.waitForEvent("download", { timeout: 30000 });
      await page.click("#save");
      const exported = await readFile(await (await pending).path(), "latin1");
      const result = sweep(exported);
      assert.deepEqual(result.columns, ["f", "S11", "S21"]);
      assert.equal(result.rows.length, 200);
      for (const [, s11, angle11, s21, angle21] of result.rows) {
        assert.ok(Math.abs(s11 - 1 / 3) < 0.000005);
        assert.ok(Math.abs(s21 - 2 / 3) < 0.000005);
        assert.equal(Math.abs(angle11), 0);
        assert.equal(Math.abs(angle21), 0);
      }
    },
  );
});
