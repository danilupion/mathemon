import base from '@slango.configs/vitest/default';
import { defineConfig, mergeConfig } from 'vitest/config';

// The API against mathemon_test, which @mathemon/db's database tests rebuild first (turbo runs them before these).
// Sign-in commits what it writes, so each file removes its accounts afterwards, and files run one at a time.
export default mergeConfig(
  base,
  defineConfig({ test: { include: ['tests/**/*.spec.ts'], fileParallelism: false } }),
);
