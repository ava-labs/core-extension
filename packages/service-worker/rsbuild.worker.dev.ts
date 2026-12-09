import {
  defineConfig,
  mergeRsbuildConfig,
  type RsbuildPlugin,
} from '@rsbuild/core';
import buildCommonConfig from './rsbuild.worker.common';
import { getDevCoreApiKeys, getEnvVars } from '../../build-scripts/getEnvVars';

const skipSourceMap = process.env.NO_SOURCE_MAPS === 'true';
// Local dev never regenerates the LavaMoat policy — keep app edits from
// silently widening permissions. Use `yarn build` (or CI) to refresh it.
const commonConfig = buildCommonConfig({ generateLavaMoatPolicy: false });

const DEV_CORE_API_KEYS_FILE = 'core-api-keys.dev.json';

// CI runs this config without watch mode and uploads `dist/` as an artifact,
// so the keys may only be written to disk by a local `yarn dev`.
const isWatchMode =
  process.argv.includes('-w') || process.argv.includes('--watch');

if (isWatchMode && process.env.CI) {
  console.warn('[dev] CI is set; not seeding Core API keys.');
}

const devCoreApiKeys =
  isWatchMode && !process.env.CI ? getDevCoreApiKeys() : {};
const shouldSeedCoreApiKeys = Object.keys(devCoreApiKeys).length > 0;

if (shouldSeedCoreApiKeys) {
  console.log(
    `[dev] Seeding Core API keys: ${Object.keys(devCoreApiKeys).join(', ')}`,
  );
}

const pluginDevCoreApiKeys = (keys: Record<string, string>): RsbuildPlugin => ({
  name: 'core:dev-core-api-keys',
  setup(api) {
    api.processAssets({ stage: 'additional' }, ({ compilation, sources }) => {
      compilation.emitAsset(
        DEV_CORE_API_KEYS_FILE,
        new sources.RawSource(JSON.stringify(keys)),
      );
    });
  },
});

export default defineConfig((...args) =>
  mergeRsbuildConfig(commonConfig(...args), {
    mode: 'development',
    source: {
      define: {
        ...getEnvVars('dev'),
        ...(shouldSeedCoreApiKeys && {
          'process.env.DEV_CORE_API_KEYS_FILE': JSON.stringify(
            `sw/${DEV_CORE_API_KEYS_FILE}`,
          ),
        }),
      },
    },
    output: {
      sourceMap: skipSourceMap ? false : { js: 'inline-source-map' },
    },
    plugins: shouldSeedCoreApiKeys
      ? [pluginDevCoreApiKeys(devCoreApiKeys)]
      : [],
  }),
);
