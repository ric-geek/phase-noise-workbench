import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(() => {
  const env = (
    globalThis as {
      process?: {
        env: Record<string, string | undefined>
      }
    }
  ).process?.env ?? {};

  const host = env.TAURI_DEV_HOST;
  const tauriPlatform = env.TAURI_ENV_PLATFORM;
  const tauriDebug = env.TAURI_ENV_DEBUG === 'true';

  return {
    plugins: [
      tailwindcss(),
      {
        name: 'desktop-branding',
        transformIndexHtml(html: string) {
          return html
            .replaceAll('/ricgeek-logo.svg', '/phase-noise-workbench-logo.svg')
            .replaceAll('Ricgeek Website', 'Phase Noise Workbench')
            .replaceAll('Ricgeek / Engineering tools', 'Phase Noise Workbench / Engineering tools')
            .replaceAll('Ricgeek home', 'Phase Noise Workbench home')
            .replaceAll('alt="Ricgeek"', 'alt="Phase Noise Workbench"')
            .replaceAll(
              'alt="Ricgeek logo: circuit chip, RF arcs and phase noise curve"',
              'alt="Phase Noise Workbench logo: RF arcs and phase noise curves"'
            )
            .replaceAll('Ricgeek', 'Phase Noise Workbench')
            .replaceAll(
              '© <span id="year"></span> Phase Noise Workbench',
              '© <span id="year"></span> Phase Noise Workbench · Made by Ricgeek'
            );
        },
      },
    ],

    publicDir: 'desktop-assets',

    clearScreen: false,

    envPrefix: ['VITE_', 'TAURI_ENV_'],

    server: {
      port: 5173,
      strictPort: true,
      host: host || false,

      hmr: host
        ? {
            protocol: 'ws',
            host,
            port: 1421,
          }
        : undefined,

      watch: {
        ignored: ['**/src-tauri/**'],
      },
    },

    build: {
      target: tauriPlatform === 'windows'
        ? 'chrome105'
        : 'safari13',

      minify: tauriDebug ? false : undefined,

      sourcemap: tauriDebug,

      rollupOptions: {
        input: {
          home: 'index.html',
          viewer: 'viewer.html',
          scaling: 'scaling.html',
        },
      },
    },
  };
});
