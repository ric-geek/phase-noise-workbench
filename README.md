# Ricgeek Website

A three-page RF tool site built with TypeScript, Tailwind CSS, and ECharts. The home page links to the phase noise viewer and an ideal phase noise scaling tool. Designed for recent Chrome and Firefox versions.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite. To create and preview a production build:

```bash
npm run build
npm run preview
```

The generated `dist/` directory can be served by any static web server. Open `/` for the home page, `/viewer.html` for the measurement viewer, or `/scaling.html` for the scaling tool.

## Desktop app: Phase Noise Workbench

The same frontend runs as **Phase Noise Workbench**, a desktop app made by Ricgeek with [Tauri](https://v2.tauri.app/). Desktop builds use their own name, logo, icon, and application identifier. The website build and the Docker deploy keep the Ricgeek Website branding.

### Prerequisites

- [Node.js](https://nodejs.org/) (and `npm`)
- [Rust](https://rustup.rs/) (`rustup` with the default stable toolchain)
- **Windows:** [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (or Visual Studio) with the **Desktop development with C++** workload (MSVC `link.exe` and Windows SDK). Windows 10 and 11 already include WebView2, which the app uses to render the interface.
- **Linux:** WebKitGTK and build dependencies required by Tauri v2 (see the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)).
- **macOS:** Xcode Command Line Tools (`xcode-select --install`).

### Development

```bash
npm install
npm run tauri dev
```

`npm run tauri dev` starts Vite on port 5173 and opens the Phase Noise Workbench window. `npm run dev` by itself still serves the website for a browser.

### Building an installer

1. Install dependencies (if not already done):

   ```bash
   npm install
   ```

2. Run the release build:

   ```bash
   npm run tauri build
   ```

   **Windows note (`link.exe` not found):** If you run `npm run tauri build` from a standard terminal and Cargo fails because `link.exe` is not in `PATH`, run the build from **x64 Native Tools Command Prompt for VS**, or initialize the MSVC environment first in `cmd.exe` (adjust the Visual Studio path/edition if needed):

   ```bat
   call "C:\Program Files\Microsoft Visual Studio\18\Community\VC\Auxiliary\Build\vcvars64.bat"
   npm run tauri build
   ```

   On the first build, Cargo downloads and compiles the Rust crates, and Tauri automatically downloads NSIS and WiX if they are not already installed.

3. Find the generated binaries and installers under `src-tauri/target/release/`:
   - Executable: `src-tauri/target/release/phase-noise-workbench.exe` (on Windows)
   - Installers: `src-tauri/target/release/bundle/` (on Windows: `.msi` under `bundle/msi/` and `-setup.exe` under `bundle/nsis/`)

The desktop application identifier is `com.phasenoise.workbench`. Since it differs from the earlier Ricgeek identifier, a previously installed desktop build may appear as a separate application and can be uninstalled manually.

## Deploy on a Docker VPS by IP address

The included `Dockerfile` builds the site with Node and serves it with Nginx. Docker Compose publishes Nginx on port 8080 of the VPS. This leaves ports 80 and 443 available to an existing Caddy installation (for example, one serving ntfy).

1. On your computer, commit and push the finished project when you are ready. The project files needed on the VPS are `Dockerfile`, `compose.yaml`, `nginx.conf`, `package.json`, `package-lock.json`, `index.html`, `viewer.html`, `scaling.html`, `tsconfig.json`, `vite.config.ts`, `public/`, and `src/`.
2. On the VPS, clone the repository or update an existing checkout. Replace `<GIT_REPO_URL>` and `<SITE_DIRECTORY>` with your values:

   ```bash
   git clone <GIT_REPO_URL> <SITE_DIRECTORY>
   cd <SITE_DIRECTORY>
   ```

   For an existing checkout, run `git pull` from that directory instead of cloning again.
3. Check that Docker and its Compose plugin are available with `docker --version` and `docker compose version`.
4. Start the website from the project directory:

   ```bash
   docker compose up -d --build
   docker compose ps
   curl -I http://127.0.0.1:8080/
   ```

5. If the VPS has a firewall, allow inbound TCP port 8080. Open `http://<SERVER_IP>:8080/` in your browser, replacing `<SERVER_IP>` with the public IP address of the VPS.

If port 8080 is already occupied, create a `.env` file beside `compose.yaml` containing `SITE_PORT=8081`, then use port 8081 in the firewall rule and browser URL. To restrict the site to the VPS itself for a future Caddy reverse proxy, put `SITE_BIND_ADDRESS=127.0.0.1` in that file. An IP-based HTTP deployment has no HTTPS; adding a domain and routing it through Caddy is the next step when you want TLS.

## Measurement data

The first column contains positive frequency offsets in Hz. Each additional column represents a phase noise trace in dBc/Hz. The table starts with 100 rows and two columns. You can edit headers, add rows or columns, select a trace to change its color or remove it, and paste blocks from a spreadsheet. Pasting beyond the current table size expands it automatically. Incomplete rows and non-positive offsets are not plotted.

The chart uses a logarithmic frequency axis. Traces receive distinct colors automatically, and you can select a trace in the input panel to change its color. Click a legend entry to hide or show its trace; this choice persists while editing data or changing axis notation. Hover to inspect point values, scroll to zoom, or right-drag across the plot to select a zoom area. Use **Reset zoom** to return to the full range.

## Phase noise scaling

Open `/scaling.html`, enter positive source and target carrier frequencies, and paste offset and original dBc/Hz columns. The output column and chart show the ideal result at the same offsets, with `L_scaled = L_original + 20 log10(f_target / f_source)`. For example, 3 GHz to 6 GHz adds about 6.02 dB. The result can be copied as offset and scaled dBc/Hz pairs. This is an ideal multiplier/divider estimate; real RF components can add noise or change the curve shape.

## Integrated phase noise

The analysis panel displays one result per trace over the full measured range or a custom offset interval. Custom bounds are clipped to each trace's measured range; no values are extrapolated. At least two valid points with distinct frequencies are required.

Results use three columns and at most two rows. From the seventh trace onward, scroll horizontally in the results area to view the remaining traces.

Between measured points, dBc/Hz is interpolated linearly against log frequency. Linear power is integrated as `A = ∫10^(L(f)/10) df`:

- `10 log10(A)` dBc is the integrated single-sideband (SSB) noise power.
- `√(2A) · 180/π` gives RMS phase in degrees.
- `√(2A) / (2π f₀)` gives RMS timing jitter in seconds, where `f₀` is the entered carrier frequency.

The factor of two converts SSB noise into total phase variance. See the [Analog Devices explanation](https://www.analog.com/en/resources/analog-dialogue/articles/the-easy-steps-to-calculate-sampling-clock-jitter-for-isolated-precision-high-speed-daqs.html).
