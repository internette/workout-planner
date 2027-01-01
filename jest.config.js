// Jest runs the tests next to the code they check (`*.test.ts`), with Next's own compiler, so the `@/` paths and the
// design system's `@moonshot/design-system/<entry>` imports work as they do in the app. Tests run in Node: they
// check the app's logic, not its screens.
const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'node',
  modulePathIgnorePatterns: ['<rootDir>/apps/native/node_modules'],
  testMatch: [
    '<rootDir>/src/**/*.test.ts',
    '<rootDir>/packages/design-system/src/**/*.test.ts',
    '<rootDir>/packages/core/src/**/*.test.ts',
    // The phone app's rules that have no phone code in them (it keeps its own install; see apps/native).
    '<rootDir>/apps/native/src/**/*.test.ts',
  ],
});
