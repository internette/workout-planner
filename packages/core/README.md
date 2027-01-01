# @moonshot/core

Moonshot's rules in plain TypeScript, shared by the web app (`src/`), its server code and the phone app.

- Import a file by its path: `import { currentStreak } from '@moonshot/core/streak/count'`.
- Nothing here may use React, the browser (`window`, `localStorage`), the database, Auth0 or environment settings, so the same code runs on the web, on the server and on a phone. Pass in the data the rules need.
- Tests sit next to the code as `<file>.test.ts` and run with `npm test` from the repository root.
- Rules move here from the web app step by step. See `docs/specs/` for what each rule should do.
