// initialize sentry first to enable error collection
import { delayCoreApiKeysLoad, initI18n, loadCoreApiKeys } from '@core/common';
import Big from 'big.js';
import 'reflect-metadata';
import { container } from 'tsyringe';
import './monitoring/initSentryForBackground';
import { BackgroundRuntime } from './runtime/BackgroundRuntime';
import { seedDevCoreApiKeys } from './runtime/seedDevCoreApiKeys';

Big.PE = 99;
Big.NE = -18;

// Initialize translations
initI18n();

if (process.env.DEV_CORE_API_KEYS_FILE) {
  delayCoreApiKeysLoad(seedDevCoreApiKeys(process.env.DEV_CORE_API_KEYS_FILE));
}

loadCoreApiKeys();

const runtime = container.resolve(BackgroundRuntime);
await runtime.activate();
