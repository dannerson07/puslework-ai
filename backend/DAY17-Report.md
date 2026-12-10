# Task 17: Backend Automated Testing and Security Audit

**Verification date:** 2026-12-10

## Automated tests

The Express app is exported separately from server startup, allowing Supertest
to exercise the API without starting the production listener.

Jest tests use MongoDB Memory Server for an isolated database. Cloudinary
upload and deletion operations are mocked in the profile-image tests.

| Test file | Coverage | Result |
| --- | --- | --- |
| `tests/auth.test.js` | Registration, validation, duplicate emails, login, cookies, current-user authentication, deactivation, and logout | 9 passed |
| `tests/users.test.js` | Admin authorization, user CRUD, role and activation changes, and invalid IDs | 6 passed |
| `tests/profileImage.test.js` | Profile-image upload and deletion with mocked Cloudinary, plus invalid image content | 2 passed |

**Total: 3 suites passed, 17 tests passed.**

## Dependency audit

The initial full audit reported 18 moderate findings in Jest's transitive
`glob` and `minimatch` dependencies. A regular `npm audit fix` changed one
package but did not resolve the findings. The suggested `--force` fix would
downgrade Jest outside its current version range, so it was not used.

Scoped npm overrides were added for Jest's dependency tree:
`glob@15.0.3` and `minimatch@11.0.12`.

Final results:

- `npm audit`: 0 vulnerabilities
- `npm audit --omit=dev`: 0 vulnerabilities
- Unresolved npm audit findings: none reported at verification time

npm audit checks published advisories for the dependency tree; it is not a
complete security assessment of the application.