# Day 17 backend test and audit report

Verified on December 10, 2026 with Node.js 24.18.0 and npm 11.16.0.

## API tests

From `backend`, run `npm test`. Jest runs the two Supertest suites serially against the exported Express app. MongoDB Memory Server starts a separate MongoDB process with temporary storage. The verification used the locally installed MongoDB 7.0.48 binary. The test helpers clear test data between cases and remove the temporary database at teardown.

| Suite | Result | Coverage |
| --- | --- | --- |
| Authentication | 11 passed | Registration, invalid inputs, duplicate email, role injection, password storage and response filtering, valid and invalid login, HttpOnly cookies, current user, deactivation and logout |
| User management | 7 passed | Admin CRUD, filtering and pagination, role and activation changes, self-lockout protection, unauthenticated and unauthorized requests, self-service editing, profile image upload and deletion |

**Result: 2 suites passed, 18 tests passed.** The upload test submits a PNG through the application and mocks the Cloudinary upload and deletion calls. It requires no Cloudinary account. Node’s VM-module flag in the test script enables dynamic imports used by the driver and image detection library.

## Dependency audit

Run these commands from `backend` to reproduce the audit against current npm advisories.

```sh
npm audit
npm audit --omit=dev
```

| Check | Result |
| --- | --- |
| Initial full backend audit | 18 moderate findings, 0 high or critical |
| After standard `npm audit fix` | 18 moderate findings remained in the Jest dependency tree |
| Final full backend audit | 0 known vulnerabilities reported |
| Final production-only backend audit | 0 known vulnerabilities reported |

The findings included transitive reports for Jest packages that depended on affected versions of `glob` and `minimatch`. The suggested Jest downgrade still reported 18 findings. The final configuration retains Jest 30.5.2 and scopes dependency overrides to its tree: `glob@15.0.3` and `minimatch@11.0.12`. Recheck those overrides when upgrading Jest. The committed lockfile records the verified dependency graph.

**Unresolved backend npm audit findings:** none at verification time. npm audit covers published dependency advisories. The passing API tests cover the behaviors listed above.
