import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    root: './',
    include: ['test/**/*.test.ts'],
    env: parse(readFileSync('.env.test')),
    fileParallelism: false,
  },
});
