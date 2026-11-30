# PUFF for the browser

Serve the static files with `npm start` from this directory, then open http://127.0.0.1:8080. Python 3 is the only runtime dependency for this local server. The simulator assets are served locally. Both pages load Google Analytics for site usage measurement. Circuit files stay in the browser.

The workspace opens on the original bandpass filter example. Focus the display for keyboard input. F1–F4 select Layout, Plot, Parts, and Board. F10 shows context help. Choose **Analyze** to run a fresh frequency sweep and wait for PUFF to display the elapsed time. **Export circuit** writes the current design and available sweep data in PUFF's own file format. Include referenced .dev files when opening your own circuit. Export edits before changing circuits or leaving the page.

## Implementation and sources

JavaScript connects the browser keyboard, canvas, and local files to the original real-mode PUFF 2.1 DOS executable running in a WebAssembly build of DOSBox. The executable handles component parsing, layout, network reduction, frequency sweeps, plotting, and file serialization. The app inherits the DOS release's conventional-memory and filename limits. The 2026 Linux source distribution in the parent repository provides the manual and example data.

| Asset | Origin |
| --- | --- |
| PUFF executable, overlay, original DOS release notes | Andreas Gerstlauer's [PUFF 2.1 archive](https://www.gerstlauer.de/puff/download/puff21.zip), SHA-256 `bf76ef6492a38807a556e902a0261614dae63dda3705535b7ccbc9a2c410e6ba` |
| Circuits, devices, PUFF license, reference manual | [PUFF Linux release 2026-01-13](https://www.pa3fwm.nl/software/puff/), vendored in `../third_party/puff` |
| JavaScript runtime and DOSBox WebAssembly | [js-dos/emulators](https://github.com/js-dos/emulators/tree/e6f4e5449a5b17ae3ea0fdccfd453c8d299e9ea5), npm package `emulators@8.5.3`. Its license is in `dist/runtime/LICENSE.txt`. |

## Numerical regression tests

Run `npm ci` and `npx playwright-core install chromium`, then `npm test`. To use a preinstalled Chromium executable, set `CHROME_BIN` to its path. The tests start a temporary local server, remove the saved S-parameter table from each input, load the circuit in Chromium, run PUFF's solver, and check the downloaded sweep against the original tables.

The three reference circuits cover 203 frequency points and 407 complex S-parameters. Comparisons require equality at the precision of the original exports, except for the amplifier's two near-zero DC transmission magnitudes, which use an absolute tolerance of 1e-12. A fourth test enters a series resistor through the keyboard editor and checks S11 = 1/3 and S21 = 2/3 across 200 frequencies, to the five decimals written by PUFF.

## Licensing

The [MIT License](../LICENSE) covers the original web code. The [component notices](dist/licenses.html) identify the PUFF and emulator licenses, source releases, and manual credits. The vendored Linux sources target Free Pascal on Linux. The corresponding source for the shipped DOS executable and overlay still needs to be verified against the original PUFF 2.1 distribution disk.
