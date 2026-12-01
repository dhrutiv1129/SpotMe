# Contributing

## Version control

1. Start from an up-to-date `main`: `git switch main`, then `git pull --ff-only`.
2. Create a focused branch, for example `git switch -c fix/123-workout-validation`.
3. Keep changes focused on one issue and update documentation when commands or
   behavior change. Never commit credentials, local configuration, or build output.
4. From `backend/`, run `./mvnw --batch-mode clean verify` before submitting.
   Inspect skipped tests as well as failures; pending contracts provide no coverage.
5. Review `git diff` and `git status`, stage the intended files, and make coherent
   commits with descriptive messages, such as `Fix negative workout weight validation`.
6. Push your branch and open a pull request targeting `main`. Explain the problem,
   resulting behavior, and validation performed. Use `Closes #123` when applicable.
7. Require a successful Backend CI run and resolve review feedback before merging.
   Repository administrators should configure the `Backend build and tests` check
   as required in the `main` branch rules; this file does not configure GitHub rules.

### Frontend changes

Use Node 24 and JDK 21 (the browser suite starts the backend). Before opening a
pull request, run these checks from the repository root:

```sh
cd frontend
npm ci
npm run typecheck
npm run test:form
npm run export:web
npx playwright install chromium
PLAYWRIGHT_CHANNEL=chromium npm run test:e2e
```

On Linux, use `npx playwright install --with-deps chromium` if browser system
dependencies are needed. In PowerShell, set `$env:PLAYWRIGHT_CHANNEL="chromium"`
and then run `npm run test:e2e`.

These checks match the `Frontend and beta browser flow` CI job. The browser suite
automatically starts Expo on port 8081 and an in-memory H2 backend on port 18080,
and runs each test in desktop and phone viewports. Stop unrelated servers on
those ports before running it, since local runs can reuse existing servers.
For equipment state changes, also run `npm run test:equipment`.

Include the checks performed in your PR description and require the frontend CI
job to pass before merging. See the [testing guide](backend/TESTING.md) for adding
browser tests, running individual tests, and finding reports and failure traces.

## Bug tracking

Search [existing issues](https://github.com/dhrutiv1129/SpotMe/issues) first.
For a new defect, choose the Bug report template and supply reproduction steps,
expected and actual behavior, the affected commit, Java version, OS, and relevant
logs with secrets removed. Record missing features as feature requests rather
than defects in functionality that has not been implemented.

Use the issue discussion to record investigation and acceptance criteria. Link
the fixing pull request, reproduce the defect before fixing it, and add a
regression test when there is implemented behavior to exercise. Verify the fix
and close the issue through the merged pull request.
