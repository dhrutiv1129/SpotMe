# Testing SpotMe

This guide covers the Spring Boot backend and Expo frontend. Use JDK 21,
Node 24, and npm. Run backend commands from `backend/` and frontend commands
from `frontend/`. The checked-in Maven wrapper downloads Maven when needed;
on Windows, replace `./mvnw` with `.\mvnw.cmd`.

## Run backend tests

```sh
./mvnw test
./mvnw --batch-mode clean verify
./mvnw -Dtest=WorkoutServiceTests test
```

`test` runs the JUnit suite; `clean verify` also packages the application and
produces a fresh JaCoCo report. Dependencies may need downloading, including
Spring Boot snapshots from the repository configured in `pom.xml`.

Default Spring tests use the in-memory H2 database configured in
[`src/test/resources/application.yaml`](src/test/resources/application.yaml),
with Flyway migrations. No external database or credentials are needed.
`BetaApiTests` starts a server on a random local port and exercises real HTTP
authentication, persistence, ownership, progress, alternatives, idempotency, and
validation. `JdbcWorkoutRepositoryTests` checks transactional rollback.

`DatabaseConnectivityTests` is skipped unless explicitly enabled. To run it,
configure `DATABASE_URL` (JDBC URL), `DATABASE_USERNAME`, and
`SUPABASE_DB_PASSWORD` for a dedicated PostgreSQL test database, then run:

```sh
RUN_POSTGRES_TESTS=true ./mvnw -Dtest=DatabaseConnectivityTests test
```

This class activates the `postgres` profile and initializes the `spotme_beta`
schema. Keep credentials outside source control.

## Run frontend tests

Install dependencies and Chromium once (on Linux, add `--with-deps` to the
Playwright install command if browser system dependencies are needed):

```sh
npm ci
npx playwright install chromium
```

Run the same checks as CI:

```sh
npm run typecheck
npm run test:form
npm run export:web
PLAYWRIGHT_CHANNEL=chromium npm run test:e2e
```

The browser command uses [`frontend/playwright.config.ts`](../frontend/playwright.config.ts).
It automatically starts an H2-backed backend on port **18080** and Expo on
**8081**, with `EXPO_PUBLIC_API_URL=http://localhost:18080`. The database is
`jdbc:h2:mem:spotme-browser-tests;DB_CLOSE_DELAY=-1`, separate from the normal
file-backed development database. Local runs reuse existing servers on those
ports: stop unrelated servers first so the suite uses the intended test database
and API URL. CI starts fresh servers.

Without `PLAYWRIGHT_CHANNEL=chromium`, the config uses installed Google Chrome.
The commands below assume Chrome; prefix them with
`PLAYWRIGHT_CHANNEL=chromium` to use the downloaded Chromium instead (in
PowerShell, set `$env:PLAYWRIGHT_CHANNEL="chromium"` before running commands).

```sh
# One file, both viewport projects
npx playwright test e2e/beta.spec.ts
# One named test, desktop only (the name filter is a regular expression)
npx playwright test -g "create a workout, swap, save, reload and see strength and history" --project=desktop
# All browser tests, phone only
npx playwright test --project=phone
```

Every browser test runs once in `desktop` and once in `phone` (390×844),
using a single worker and the UTC timezone. The phone project uses a browser
viewport; native iOS/Android behavior still needs device testing.

Additional focused suites:

| Command | Scope |
| --- | --- |
| `npm run test:form` | Form Coach logic in `tests/form-coach/*.spec.ts`; runs in Node through Playwright, without a browser, backend, or model download. |
| `npm run test:equipment` | Equipment state tests in `tests/state/equipmentSettings.test.cjs`, using Node's test runner. |
| `npm run test:equipment:ui` | `e2e/equipment.spec.ts` with mocked HTTP, desktop/phone projects, and Expo on port 8082; no backend is started by this config. |

The default browser suite includes the beta, equipment, and Form Coach specs.
Form Coach browser tests mock the API and pose SDK; its real-model smoke test
is opt-in with `FORM_COACH_REAL_MODEL=1`. See the
[Form Coach testing guide](../docs/FORM_COACH_TESTING.md) for details and manual checks.

## Reports and debugging

| Output | Location / command |
| --- | --- |
| Backend test results | `backend/target/surefire-reports/` |
| Backend coverage after `verify` | `backend/target/site/jacoco/index.html` (HTML), `jacoco.xml`, and `jacoco.csv` |
| Browser results and retained failure traces | `frontend/test-results/` |
| Open a failed browser trace from `frontend/` | `npx playwright show-trace test-results/<test-directory>/trace.zip` |

`./mvnw test` records JaCoCo execution data but does not generate the coverage
report. There is no configured coverage threshold. Playwright uses the console
`list` reporter by default; to generate HTML, run
`npx playwright test --reporter=html`, then `npx playwright show-report` from
`frontend/` (report directory: `playwright-report/`).

## Add a backend test

- Mirror the production package under `backend/src/test/java/com/spotme/` and
  name the class `*Tests` (or `*Test`). Use JUnit Jupiter and AssertJ with
  descriptive methods and readable Arrange–Act–Assert steps.
- Keep business-rule tests as plain Java tests. For service tests, construct
  the real service with Mockito mocks for its dependencies, stub responses with
  `when(...).thenReturn(...)`, and verify meaningful interactions. Cover failure
  paths; never mock the method under test. Follow
  [`WorkoutServiceTests`](src/test/java/com/spotme/workout/WorkoutServiceTests.java).
- Use `@SpringBootTest` for wiring or persistence; use
  `webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT` for HTTP tests,
  following [`BetaApiTests`](src/test/java/com/spotme/integration/BetaApiTests.java).
  Use synthetic users and isolated data, and fixed clocks for date-sensitive rules.
- Run the class with `./mvnw -Dtest=YourFeatureTests test`, then the full suite.

The `*PendingTests` classes contain disabled contracts with deliberate `fail(...)`
bodies. They are skipped and provide no behavior coverage; their annotations may
also predate integrated features. Reconcile each contract with existing tests,
replace placeholders with real assertions, and remove `@Disabled` and the
`pending` tag only when the class is executable. Do not enable placeholders alone.

## Add a frontend browser test

- Add a descriptively named `*.spec.ts` under `frontend/e2e/`, or extend the
  relevant existing spec. Import `test` and `expect` from `@playwright/test` and
  name tests after observable user behavior. The default config discovers these
  files and runs them in both viewport projects.
- Follow [`beta.spec.ts`](../frontend/e2e/beta.spec.ts) for real API flows:
  navigate with `page.goto('/')`, find controls by `getByRole` / `getByLabel`
  (use `exact: true` where needed), and use awaited Playwright assertions rather
  than fixed sleeps.
- Give each registration a unique synthetic email, for example
  `` `${prefix}-${Date.now()}-${test.info().project.name}@example.com` ``.
  Keep tests independent of prior tests and account IDs; the H2 server is shared
  across the run, while browser contexts are isolated per test.
- For isolated UI behavior, follow `equipment.spec.ts` or `form-coach.spec.ts`
  and intercept HTTP with `page.route`. Keep real API integration checks in the
  beta flow and make mocked boundaries explicit.
- Run the new test with `-g "name" --project=desktop`, then both projects with
  `npm run test:e2e`. Put browser-independent Form Coach logic tests under
  `frontend/tests/form-coach/` and run them with `npm run test:form`.

## What CI runs

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on pushes to
`main`, pull requests targeting `main`, and manual dispatch:

| Job | Checks | Uploaded artifacts |
| --- | --- | --- |
| Backend build and tests | Temurin Java 21; `./mvnw --batch-mode clean verify` | `backend-test-results` (Surefire) and `backend-jacoco-coverage`, attempted even on failure |
| Frontend and beta browser flow | Node 24 and Java 21; `npm ci`, `npm run typecheck`, `npm run test:form`, `npm run export:web`, Chromium installation, `npm run test:e2e` with `PLAYWRIGHT_CHANNEL=chromium` | `beta-browser-results` from `frontend/test-results/`, on failure |

The equipment state command and the dedicated equipment UI config are available
locally but are not separate CI steps; `equipment.spec.ts` runs in the default
browser suite. Opt-in PostgreSQL and real-model checks are not enabled in CI.
