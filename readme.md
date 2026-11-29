# PUFF Microwave CAD

[Open PUFF at www.puffrf.com](https://www.puffrf.com/)

PUFF lets you lay out a microwave circuit and see how it reflects and transmits signals across a range of frequencies. This browser edition runs the original PUFF 2.1 DOS program through WebAssembly, preserving its solver and keyboard-driven editor.

## Try the bandpass filter

The app opens with a bandpass filter already laid out. Choose **Analyze** to sweep the frequency and plot the circuit’s scattering parameters (S-parameters). The magnitude plot shows the filter’s passband in dB. The Smith chart shows how the complex response changes with frequency. In the **Plot** window, use **Page Up** and **Page Down** to inspect individual frequencies.

Use **F1** for the circuit layout, **F2** for plot settings, **F3** for parts, and **F4** for board properties. You can edit the example, start with a blank board, or open a `.puf` circuit with its companion `.dev` files. Choose **Export circuit** to save your work.

## Original developers and sources

Scott W. Wedge, Richard Compton, and David Rutledge developed PUFF at the California Institute of Technology. Andreas Gerstlauer later extended it to version 2.1. His release page documents those enhancements and hosts the DOS program used here. [Andreas Gerstlauer’s PUFF 2.1 project page](https://www.gerstlauer.de/puff/)

Pieter-Tjerk de Boer ported PUFF to Linux, with later contributions from Leland C. Scott. De Boer’s distribution includes the GPLv3 Pascal sources, example circuits, and original manual. [PUFF source distribution](https://www.pa3fwm.nl/software/puff/)

For local setup and numerical regression tests, see the [web app README](web/README.md).
