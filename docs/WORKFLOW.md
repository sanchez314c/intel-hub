# Intel Hub — Development Workflow

## Daily Dev Loop

```bash
npm run typecheck       # verify types before touching anything
npm run dev             # start with watch mode
# make changes
# tsx auto-restarts
npm run typecheck       # verify again before committing
```

## Git Practices

This is a solo project. No branch strategy enforced. Recommended:

```bash
git checkout -b feature/your-feature
# make changes
npm run typecheck
git add src/the-files-you-changed.ts
git commit -m "feat: description"
git checkout main
git merge feature/your-feature
```

Commit types (conventional commits):
- `feat:` — new feature
- `fix:` — bug fix
- `refactor:` — code change with no behavior change
- `docs:` — documentation only
- `chore:` — tooling, deps, config

## Before Committing

1. `npm run typecheck` — must pass with zero errors
2. Test the change manually: start the service, trigger a sweep via `POST /api/collect`, check logs
3. Update `CHANGELOG.md` with what changed
4. Update `VERSION_MAP.md` if bumping version

## Adding a Feature Checklist

- [ ] Types defined in `src/shared/types.ts` first
- [ ] New source adapters implement `SourceAdapter` interface
- [ ] New LLM prompts go in `src/llm/prompts.ts`
- [ ] New config values added to `src/config.ts` with env var + default
- [ ] New API endpoints added to `src/web/server.ts`
- [ ] `npm run typecheck` passes

## Testing

No automated test suite. Manual validation:

1. Start service: `./run-source-linux.sh`
2. Trigger sweep: `curl -X POST http://localhost:47391/api/collect`
3. Check job result: `curl http://localhost:47391/api/jobs`
4. Check articles: `curl http://localhost:47391/api/articles | jq '.count'`
5. Check sources: `curl http://localhost:47391/api/sources`
6. Test digest: `curl -X POST http://localhost:47391/api/digests/generate -H 'Content-Type: application/json' -d '{"type":"daily"}'`

## Bumping the Version

1. Update `package.json` `version` field
2. Add entry to `CHANGELOG.md`
3. Update `VERSION_MAP.md`
4. `git tag v1.x.x && git push --tags`

## Dependency Updates

```bash
npm outdated           # see what's behind
npm update             # update within semver ranges
npm run typecheck      # verify types still work
```

For major version bumps, check changelogs before updating — `express` 5 and `better-sqlite3` 12+ have breaking API changes.
