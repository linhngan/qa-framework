# Auth API (dev)

<!-- generated:start -->
<!-- Managed by scripts/vault-sync.mjs --write. Edits between these markers are replaced. -->
- **Source:** [tests/blog/api/auth.spec.ts](../../../../tests/blog/api/auth.spec.ts)
- **SHA-256:** `7ac4a8514061aeed6af725ce192ef8afa60338e8dca24c064e3db73d18f256da`
- **Parser:** typescript 6.0.3 · ok
- **Tests (6):**
  - Auth API (dev) › TC-API-010 author login returns a token and a complete user without password_hash
  - Auth API (dev) › TC-API-012 login with an unknown email is refused with 401 and no token
  - Auth API (dev) › TC-API-013 /me returns the user who owns the token
  - Auth API (dev) › TC-API-014 /me without a token is refused with 401
  - Auth API (dev) › TC-API-015 login cookie is HttpOnly, SameSite=Lax and Secure on https
  - Auth API (dev) › TC-API-077 login with a missing email or password is refused without a token or a session
- **Page Object imports:** none
<!-- generated:end -->
