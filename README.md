# Phase Noise Workbench

A desktop toolkit for visualizing RF phase noise measurements, calculating integrated noise and RMS jitter, and comparing ideal frequency-scaled traces. Built with Tauri 2, Rust, TypeScript, Vite, Tailwind CSS, and Apache ECharts.

Analysis runs locally on your computer. No account or remote analysis service is required.

![Phase Noise Viewer with two example traces and integrated RMS phase](docs/images/viewer.png)

## Features

### Phase Noise Viewer

- Compare multiple phase noise traces on a logarithmic offset-frequency axis.
- Edit trace names and colors, add or remove trace columns, and add rows in batches of 100.
- Paste rectangular spreadsheet data; the table expands automatically.
- Switch axis labels between decimal and scientific notation.
- Toggle traces in the legend, inspect values with tooltips, zoom with the mouse wheel, and select a zoom region with the right mouse button.
- Calculate integrated SSB noise power in dBc, RMS phase in degrees, or RMS timing jitter in seconds.
- Integrate each trace over its full measured range or a custom offset interval.

### Phase Noise Scaling

- Set source and target carrier frequencies independently in Hz, kHz, MHz, or GHz.
- Overlay the original trace and its ideally scaled result at the same offsets.
- View the carrier ratio and noise shift as inputs change.
- Copy valid offset/scaled-noise pairs to the clipboard.
- Use legend, tooltip, notation, and zoom controls.

## Screenshots and demonstration

These are real captures of the Windows Tauri application. The curves use illustrative example data, not instrument measurements.

### Tool selection

![Phase Noise Workbench home screen](docs/images/home.png)

### Ideal frequency scaling

Scaling from 3 GHz to 6 GHz adds approximately 6.02 dB:

![Original and scaled phase noise at 3 GHz and 6 GHz](docs/images/scaling.png)

### Animated demonstration

This looping screenshot sequence shows the running application with a fixed 3 GHz source and targets of 1.5, 3, 6, and 12 GHz. Each frame is an actual application capture, with pauses for readability.

![Real application captures showing changes in ideal phase noise scaling](docs/images/scaling-demo.gif)

## Getting started

### Prerequisites

- Node.js and npm compatible with the project's Vite dependency (see `package-lock.json`).
- Stable Rust supporting version 1.92 or newer, as required by `src-tauri/Cargo.toml`.
- Native dependencies for your platform:

| Platform | Requirements |
| --- | --- |
| Windows | MSVC C++ build tools, Windows SDK, and Microsoft Edge WebView2 Runtime |
| macOS | Xcode Command Line Tools and the Tauri platform prerequisites |
| Linux | WebKitGTK and the distribution-specific Tauri build dependencies |

See the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for platform setup. Screenshots were captured on Windows; other platforms have not been validated by these captures.

### Run the desktop application

From the repository root:

```bash
npm ci
npm run tauri dev
```

Tauri starts Vite on port 5173 and opens the desktop window. That port must be available.

### Build the desktop application

```bash
npm run tauri build
```

This checks TypeScript and builds the frontend before compiling and bundling the native app. Output is written under `src-tauri/target/release/`, with installers in `src-tauri/target/release/bundle/`. On Windows, the executable is `phase-noise-workbench.exe`; installer bundles are generated in the corresponding `msi/` and `nsis/` directories when those bundle tools are available.

If a Windows build cannot find `link.exe`, use the **x64 Native Tools Command Prompt for Visual Studio** or initialize the MSVC environment in your terminal.

### Development commands

| Command | Purpose |
| --- | --- |
| `npm run tauri dev` | Run the desktop app with the frontend development server |
| `npm run tauri build` | Build and bundle the desktop app |
| `npm run build` | Type-check TypeScript and build the frontend |
| `npm run dev` | Run only the Vite frontend server for UI development |
| `npm run preview` | Preview the built frontend locally |

## Working with measurement data

Open **Viewer** and paste numeric values into the first offset cell. The first column holds positive frequency offsets in Hz; each additional column holds a trace in dBc/Hz. Paste numeric rows without headers, then edit column names separately.

Copy this tab-separated block to reproduce the demonstration traces:

```text
10	-62	-68
30	-77	-82
100	-92	-98
300	-103	-109
1000	-112	-119
3000	-119	-126
10000	-128	-134
30000	-136	-141
100000	-143	-147
300000	-148	-151
1000000	-151	-154
```

The table starts with 100 rows and one trace column. Pasting supports tabs, semicolons, or whitespace as column separators. Numbers support decimal points, decimal commas, and scientific notation such as `1e6`. Comma-separated CSV is not a supported column delimiter. Blank or invalid values and non-positive offsets are omitted from the corresponding plotted trace. Valid points are sorted by frequency.

For **Scaling**, paste just the first two columns: offset and original noise. The third column is calculated automatically. **Copy scaled data** copies valid, frequency-sorted offset/scaled-noise pairs without headers.

Data lives in the current page's memory. There is no implemented project save/load workflow or direct measurement-file import. Retain the original data before reloading, closing the app, or navigating between tools.

## Calculation model

### Integrated phase noise and jitter

The application interpolates dBc/Hz linearly against log-frequency and integrates the resulting linear power over the selected interval:

$$
A = \int_{f_\mathrm{start}}^{f_\mathrm{end}} 10^{L(f)/10}\,df
$$

| Result | Formula |
| --- | --- |
| Integrated SSB noise power | $10\log_{10}(A)$ dBc |
| RMS phase | $\sqrt{2A}\,180/\pi$ degrees |
| RMS timing jitter | $\sqrt{2A}/(2\pi f_0)$ seconds |

Here, $L(f)$ is SSB phase noise in dBc/Hz and $f_0$ is the positive carrier frequency entered in Hz for jitter calculations. The factor of two converts integrated SSB noise into phase variance.

At least two valid points at distinct frequencies are needed for a nonzero integration interval. Custom bounds are clipped independently to each trace's measured range, with no extrapolation. Hiding a trace in the legend affects the chart; its integration result remains available.

### Ideal carrier-frequency scaling

$$
L_\mathrm{scaled}(f) = L_\mathrm{original}(f) + 20\log_{10}\left(\frac{f_\mathrm{target}}{f_\mathrm{source}}\right)
$$

Both carriers must be positive. Offsets remain unchanged. Doubling the carrier adds about 6.02 dB; halving it subtracts about 6.02 dB. This models ideal multiplication or division of the same signal. Real synthesizers, multipliers, and dividers can introduce additional noise or change the curve shape.

## Project structure

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/home.ts` | Tool-selection screen |
| `viewer.html`, `src/main.ts` | Measurement table, multitrace plotting, integration, and jitter |
| `scaling.html`, `src/scaling.ts` | Ideal frequency scaling and clipboard output |
| `src/chartZoom.ts` | Shared right-drag chart zoom |
| `src/input.css` | Tailwind CSS and interface styling |
| `desktop-assets/` | Desktop frontend branding |
| `src-tauri/` | Rust shell, capabilities, icons, and bundle configuration |
| `docs/images/` | Real screenshots and animated demonstration |

Numerical analysis and plotting run in the TypeScript frontend. Rust supplies the Tauri desktop shell and debug logging. The application identifier is `com.phasenoise.workbench`.

## Contributing

Keep changes focused and include steps to reproduce reported issues. Before proposing a change, run `npm run build` and check the affected workflow in `npm run tauri dev`.

Created by **Ricgeek**.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Ricgeek.
Third-party dependencies retain their respective licenses.

## Automated releases

Pushing a version tag such as `v1.0.0` triggers the release workflow. The tag
must match the version in the npm manifests, Cargo manifest, and Tauri configuration.
The workflow builds Windows x64, Linux x64, and macOS Apple Silicon installers,
attaches them to a draft release, and publishes it only after all three builds succeed.
If a build fails, the release remains a draft; inspect the Actions logs and rerun
the failed jobs after resolving the cause.

| Platform | Release bundles |
| --- | --- |
| Windows x64 | NSIS `.exe` and MSI `.msi` installers |
| Linux x64 | `.AppImage`, `.deb`, and `.rpm` packages |
| macOS Apple Silicon | `.dmg` and application bundle archive |

Windows installers are unsigned. macOS bundles use an ad-hoc signature and are
not notarized by Apple, so operating-system verification prompts may appear.
No signing certificates or additional GitHub secrets are required for these builds;
the workflow uses the repository's automatic `GITHUB_TOKEN`.
