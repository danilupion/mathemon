import base from '@slango.configs/vitest/default';
import { defineConfig, mergeConfig } from 'vitest/config';

// What the screens decide; the screens themselves are tested end to end (e2e).
export default mergeConfig(base, defineConfig({ test: { include: ['src/**/*.spec.ts'] } }));
