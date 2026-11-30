import zip from 'bestzip';
import pjson from '../package.json' with { type: 'json' };
import fs from 'fs';
import path from 'path';

const { version } = pjson;

if (!fs.existsSync('builds')) {
  fs.mkdirSync('builds');
}

const cwd = 'dist';

if (fs.existsSync(path.join(cwd, 'sw', 'core-api-keys.dev.json'))) {
  console.error(
    'dist/ was built by `yarn dev` and contains local API keys. Run `yarn build` or `yarn build:alpha` before zipping.',
  );
  process.exit(1);
}

zip({
  cwd,
  source: '*',
  destination: `../builds/avalanche-wallet-extension.zip`,
})
  .then(() => {
    console.log(`version ${version} successfully created in /builds`);
  })
  .catch((err) => {
    console.error(err.stack);
    process.exit(1);
  });
