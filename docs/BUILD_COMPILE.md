# Intel Hub — Build & Compile

## No Build Step

Intel Hub has no compilation step. TypeScript files are executed directly by `tsx`, which transpiles on the fly using Node.js's transform hooks.

```bash
# This is the entire "build" process:
npm install
./run-source-linux.sh
```

## Why No Build Step

- `tsx` (TypeScript Execute) strips types and runs `.ts` files directly via Node.js
- No `tsc` output in `dist/` is needed or used at runtime
- Eliminates watch/rebuild cycles during development
- The `tsconfig.json` `outDir: "dist"` entry is vestigial — it exists for `tsc --noEmit` compatibility only

## Type Checking

To verify types without running:
```bash
npm run typecheck
# runs: tsc --noEmit
```

This is the only use of `tsc` in this project. It validates types and import paths but produces no output files.

## Running

```bash
# Production (recommended)
./run-source-linux.sh

# Direct
npm start           # tsx src/index.ts
npm run dev         # tsx watch src/index.ts (restarts on changes)
```

## Module System

The project uses ESM (`"type": "module"` in `package.json`). Important consequences:

1. All imports use `.js` extensions, even when the source file is `.ts`:
   ```typescript
   import { config } from "./config.js";  // correct for tsx + NodeNext
   ```
2. `__dirname` and `__filename` are not available — use `import.meta.url`:
   ```typescript
   const __filename = fileURLToPath(import.meta.url);
   const __dirname = dirname(__filename);
   ```
3. Top-level `await` is available.

## Packaging for Production

If you need to deploy without `tsx` as a runtime dependency:

```bash
npx tsc                          # compile to dist/
node --experimental-vm-modules dist/index.js
```

But the recommended production deploy is still `tsx src/index.ts` — it's stable and avoids keeping compiled output in sync.

## Dependencies

```bash
npm install          # installs all deps from package-lock.json
npm ci               # clean install (for CI/CD)
```

Runtime deps: `better-sqlite3`, `dotenv`, `express`, `ws`
Dev deps: `tsx`, `typescript`, `@types/*`

`better-sqlite3` includes a native addon compiled during `npm install`. Requires a C++ build toolchain (`build-essential` on Ubuntu). If this fails:
```bash
sudo apt-get install build-essential python3
npm install
```
