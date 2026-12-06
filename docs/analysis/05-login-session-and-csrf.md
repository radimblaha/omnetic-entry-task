# Login, session and CSRF: checked before phase 2

Before the login and the todo endpoints are built, a minimal login with `json_login` was set up and tested against the running stack, to check what the decision log left open ([docs/plan.md](../plan.md), "Verify first", items 1–4). Item 5, forms with the React Compiler, is in [analysis 06](./06-forms-with-the-react-compiler.md).

## The questions

1. Does `json_login` start a session, is the session ID renewed on login, and does logout end the session on the server? (ADR-019, ADR-030)
2. Does `login_throttling` apply to `json_login`, and can a throttled login be answered with 429 instead of 401? (ADR-030, ADR-031)
3. Does Symfony's stateless CSRF check let our own `POST` through and reject one from another origin, one with no `Origin` and no `Referer`, and one with `Origin: null`? Which origin does Symfony treat as its own, and must the frontend still send a token? How are login and logout protected? (ADR-028)
4. Is the `SameSite=Strict` session cookie sent with the frontend's requests through the Vite proxy? (ADR-018)

## Short answer

| Question                               | Result                                                                                                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Session start, ID renewal, logout   | Works as the ADRs assume. One side effect of our CSRF check, found and fixed (see [Logout and the CSRF strategy](#logout-and-the-csrf-strategy)).                                 |
| 2. Throttling, 429                     | Works. The 6th failed attempt in a minute gets 429 from our failure handler. `Retry-After` was added in phase 2.                                                                  |
| 3. CSRF                                | Symfony's check works, but **not with `#[IsCsrfTokenValid]` as ADR-028 said**: one request listener runs it for every state-changing API request. ADR-028 is changed accordingly. |
| 4. `SameSite=Strict` through the proxy | Works in Chromium: the cookie is sent with every request from the app, and a request from another origin is refused.                                                              |

## Setup

- The stack from `docker compose up`: nginx, PHP 8.5.13 (FPM), PostgreSQL 18.7, Symfony 8.2.0 (`symfony/security-bundle`, `security-http`, `security-csrf`, `rate-limiter`, `http-foundation`, all v8.2.0).
- The frontend's Vite dev server (`vite` 6.4.6) on `http://localhost:5173`, which forwards `/api` to nginx. All requests below go through it, as the browser's would.
- Chromium (HeadlessChrome 158) driven by Playwright for item 4.
- Two users created in the dev database by hand, with the password `correct horse battery`.

The minimal implementation is what phase 2 builds on, not throwaway code:

- [`config/packages/security.yaml`](../../backend/config/packages/security.yaml): `json_login` with our failure handler, `login_throttling` (5 attempts per minute), `logout`.
- [`AuthController`](../../backend/src/Controller/AuthController.php): `POST /api/login` returns the user, `POST /api/logout`, `GET /api/me`.
- [`LoginFailureHandler`](../../backend/src/Security/LoginFailureHandler.php): a generic 401, or 429 when throttled, as Problem Details.
- [`LogoutListener`](../../backend/src/EventListener/LogoutListener.php): logout answers 204.
- [`SameOriginListener`](../../backend/src/EventListener/SameOriginListener.php): the CSRF check.
- Session settings in [`framework.yaml`](../../backend/config/packages/framework.yaml): 30-day cookie and garbage-collection lifetime, `SameSite=Strict` (ADR-018).

The behavior is locked by PHPUnit tests: [`AuthTest`](../../backend/tests/Api/AuthTest.php) and [`SameOriginTest`](../../backend/tests/Api/SameOriginTest.php). Each was checked to fail when the thing it tests is switched off: with the CSRF listener disabled, 9 cases of `SameOriginTest` fail; with `session_fixation_strategy: none`, both ID-renewal tests fail.

## What the source says

The Symfony docs do not answer the questions above, so the installed v8.2.0 code was read. The links point to the same files at the `v8.2.0` tag.

- **Session ID renewal.** The firewall's `session_fixation_strategy` defaults to `migrate` ([`MainConfiguration.php`, lines 75–78](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Bundle/SecurityBundle/DependencyInjection/MainConfiguration.php#L75-L78)). `migrate` calls `$session->migrate(true)`, which gives the session a new ID and deletes the old one ([`SessionAuthenticationStrategy.php`, lines 53–57](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/Session/SessionAuthenticationStrategy.php#L53-L57)). It is skipped only when the same user logs in again with the same kind of token ([`SessionStrategyListener.php`, lines 44–53](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/EventListener/SessionStrategyListener.php#L44-L53)).
- **Throttling.** `LoginThrottlingListener` counts each attempt before the password is checked and throws `TooManyLoginAttemptsAuthenticationException` when the limit is reached ([lines 80–83, 112–120](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/EventListener/LoginThrottlingListener.php#L80-L120)). It is an authentication failure, so it goes to the authenticator's failure handler; `json_login` without a handler answers it with a 401 JSON body ([`JsonLoginAuthenticator.php`, line 128 on](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/Authenticator/JsonLoginAuthenticator.php#L128)). Our handler turns it into a 429.
- **The CSRF check.** [`SameOriginCsrfTokenManager::isValidOrigin()`](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Csrf/SameOriginCsrfTokenManager.php#L261-L282):
  - If `Sec-Fetch-Site` is present, it decides alone: only `same-origin` passes.
  - Otherwise `Origin`, then `Referer`, are compared with the request's own `scheme://host:port`.
  - `Origin: null` counts as a missing header, so the check falls back to `Referer`.
  - With none of the headers and no double-submit token, the request is refused ([lines 144–148](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Csrf/SameOriginCsrfTokenManager.php#L144-L148)).
  - The token value must be at least 24 characters, or equal to the cookie name, which means "no double-submit token, check the headers only" ([lines 128, 289–291](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Csrf/SameOriginCsrfTokenManager.php#L128)).
- **`#[IsCsrfTokenValid]` needs a token value in the request.** When none is found, it throws before the manager is asked ([`IsCsrfTokenValidAttributeListener.php`, lines 68–73](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/EventListener/IsCsrfTokenValidAttributeListener.php#L68-L73)). And it runs at the controller, while `json_login` checks the password earlier, in the firewall (`kernel.request`, priority 8, [`Firewall.php`, line 111](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/Firewall.php#L111)). So the attribute cannot protect the login.

## Results

### 1. Session

| Check                                                                    | Result                                                                                                          |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Login                                                                    | 200 `{"username":"eddie.brown"}`, `Set-Cookie: PHPSESSID=…; Max-Age=2592000; path=/; httponly; samesite=strict` |
| `GET /api/me` with the cookie                                            | 200 with the user                                                                                               |
| The session in PostgreSQL                                                | A row in `sessions` holding the security token, expiring in 30 days                                             |
| Login with a session ID chosen beforehand (`Cookie: PHPSESSID=planted…`) | A new ID is issued; the planted one is not used                                                                 |
| Login as another user in an existing session                             | A new ID; the old row is deleted                                                                                |
| Login again as the same user in the same session                         | The ID stays. This is the exception in `SessionStrategyListener`; the user's rights do not change.              |
| Logout                                                                   | 204, `Set-Cookie: PHPSESSID=deleted; … Max-Age=0`, the row is deleted, `GET /api/me` with the old cookie: 401   |

OWASP requires renewing the ID "after any privilege level change" (quoted in ADR-019); logging in from no session or as another user is such a change, and both renew it.

### Logout and the CSRF strategy

The first logout after adding the CSRF listener did not delete the cookie: it set a new `PHPSESSID` for 30 days, and a new session row appeared holding only `csrf-token: 257`.

The cause: after the check, the CSRF manager leaves the method it used in a request attribute, and Symfony's `SameOriginCsrfListener` stores it in the session on the response ([`SameOriginCsrfListener.php`, lines 58–69](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Csrf/SameOriginCsrfListener.php#L58-L69)). It is meant to stop a session that used a double-submit token from falling back to the headers. Logout had just emptied the session; the stored value made it non-empty again, so Symfony saved it as a new session instead of deleting the cookie.

The logged-in session was destroyed either way, so this was not a security hole, but it left an anonymous session behind on every logout. We never use the double-submit token, so the stored value protects nothing; our listener removes the attribute after the check. `AuthTest::testLogoutEndsTheSession` now checks that the cookie is deleted.

### 2. Throttling

Five wrong passwords, then more, for one username from one IP:

```text
{"type":"about:blank","title":"Unauthorized","status":401} 401     ← attempts 1–5
{"type":"about:blank","title":"Too Many Requests","status":429} 429  ← attempt 6
```

- The right password within the same minute also gets 429.
- An unknown username gets exactly the same 401 as a wrong password (ADR-019).
- It also takes as long. For an unknown username, Symfony's [`UserNotFoundPasswordCheckListener`](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Component/Security/Http/EventListener/UserNotFoundPasswordCheckListener.php#L57-L62) hashes the presented password before rejecting it, so both cases cost one Argon2id operation (about 140 ms in the php container with Symfony's default `sodium` parameters, `t=4`, `m=64 MiB`). It runs before the password check (priority 257) and is registered for every firewall unless all security errors are exposed ([`SecurityExtension.php`, lines 647–654](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Bundle/SecurityBundle/DependencyInjection/SecurityExtension.php#L647-L654)); `debug:event-dispatcher` lists it for our firewall. Four logins of each kind through the proxy, in seconds: wrong password 0.21, 0.17, 0.17 (after a first, warm-up 0.44), unknown username 0.18, 0.18, 0.18, 0.16.
- **The limits count by the client's IP, and PHP sees the proxy's.** Symfony builds two limiters from the config, 5 attempts per username and IP and 25 per IP ([`LoginThrottlingFactory.php`, lines 70–82](https://github.com/symfony/symfony/blob/v8.2.0/src/Symfony/Bundle/SecurityBundle/DependencyInjection/Security/Factory/LoginThrottlingFactory.php#L70-L82)), with the IP from `Request::getClientIp()`. Without trusted proxies that is the address of whatever is in front of PHP: in dev the Vite proxy for every browser, in production the reverse proxy. Then anyone could lock a username for a minute with 5 wrong passwords, and 25 failed logins a minute would lock the login for everybody. It does not matter for local dev; production needs `framework.trusted_proxies` and the client's IP forwarded (ADR-019).
- The 429 had no `Retry-After` header. Added in phase 2: the exception gives whole minutes, so the handler sends at least 60 seconds (ADR-019).

### 3. CSRF

Without any check, a login with `Origin: https://evil.example` returned 200. With `SameOriginListener`, `POST` requests to the API through the proxy (target origin `http://localhost:5173`):

| Headers                                              | Status    | Note                                                                                          |
| ---------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------- |
| `Origin: http://localhost:5173`                      | 200       | What our frontend sends                                                                       |
| `Origin: https://evil.example`                       | 403       |                                                                                               |
| `Origin: http://localhost:8000` (nginx's own port)   | 403       | Another origin, although the same site                                                        |
| No `Origin`, no `Referer`                            | 403       | Symfony alone                                                                                 |
| `Origin: null`                                       | 403       | Symfony alone                                                                                 |
| `Origin: null` and our `Referer`                     | 200 / 403 | 200 with Symfony alone, which falls back to `Referer`; 403 with our extra check               |
| Our `Referer` only                                   | 200       |                                                                                               |
| A foreign `Referer` only                             | 403       |                                                                                               |
| `Sec-Fetch-Site: same-origin` and a foreign `Origin` | 200       | `Sec-Fetch-Site` decides alone. Only a non-browser client can send this, and it needs no CSRF |
| `Sec-Fetch-Site: same-site`                          | 403       | A frontend on another port or subdomain would be refused, so it must use the proxy            |
| `Sec-Fetch-Site: cross-site`                         | 403       |                                                                                               |
| `GET /api/me` with a foreign `Origin`                | 401       | Safe methods are not checked; 401 only because there is no session                            |

`Sec-Fetch-Site` and `Origin` are forbidden request headers: a page's JavaScript cannot set them ([MDN, Forbidden request header](https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header): "Names starting with `Sec-` are reserved for creating new headers safe from APIs that grant developers control over headers, such as `fetch()`"; `Origin` is on the list). `same-origin` means "the same origin (same scheme, host and port)" ([MDN, Sec-Fetch-Site](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site)).

The answers to ADR-028's open points:

- **No header, or `Origin: null`:** Symfony already refuses a request with neither header. It does not refuse `Origin: null` when a matching `Referer` is present, so our listener refuses it, as ADR-028 planned.
- **Token value:** none is needed from the frontend. The listener passes the cookie name as the value, which tells the manager to check the headers only.
- **Our origin:** Symfony compares with the request's own scheme, host and port. Through the Vite proxy the browser and Symfony both see `http://localhost:5173` (the proxy keeps the `Host` header). Behind a reverse proxy in production, trusted proxies must be configured, as the manager's own docblock says.
- **Login and logout:** protected by the same listener, before the firewall.

### 4. The cookie in the browser

The [script in the appendix](#appendix-the-browser-check), run in Chromium against the stack:

```text
login    {"status":200,"body":"{\"username\":\"anette.black\"}"}
cookie   {"httpOnly":true,"sameSite":"Strict","secure":false,"days":30}
me       {"status":200,"body":"{\"username\":\"anette.black\"}"}
js sees  ""
other origin fetch logout {"error":"TypeError: Failed to fetch"}
other origin form logout 403
me after the attempts {"status":200,"body":"{\"username\":\"anette.black\"}"}
logout   {"status":204,"body":""}
me       {"status":401,"body":"{\"type\":\"about:blank\",\"title\":\"Unauthorized\",\"status\":401,\"detail\":\"Full authentication is required to access this resource.\"}"}

requests as sent by the browser:
POST /api/login origin=http://localhost:5173 sec-fetch-site=same-origin cookie=no
GET /api/me origin=undefined sec-fetch-site=same-origin cookie=yes
GET /api/me origin=undefined sec-fetch-site=same-origin cookie=yes
POST /api/logout origin=http://localhost:5173 sec-fetch-site=same-origin cookie=yes
GET /api/me origin=undefined sec-fetch-site=same-origin cookie=no
```

- The cookie is `HttpOnly` (JavaScript sees an empty `document.cookie`), `SameSite=Strict` and lasts 30 days. `Secure` is off because the dev stack runs on plain HTTP (`cookie_secure: auto`).
- Every request from the app carries the cookie and `Sec-Fetch-Site: same-origin`; `POST` requests also carry `Origin`.
- From `http://127.0.0.1:5173`, another origin and another site, both a `fetch` and a plain HTML form tried to log the user out. nginx logged a 403 for both (the browser hides the `fetch` response, hence "Failed to fetch"), and the session stayed valid.

## Conclusions and impact on the decisions

- **ADR-019, ADR-030:** confirmed as decided. `json_login` starts the session, the ID is renewed, logout ends the session on the server, throttling applies to `json_login`, and an unknown username is answered as fast as a wrong password. The per-IP limits need trusted proxies in production.
- **ADR-031:** a throttled login is a 429 through our failure handler, with `Retry-After` since phase 2.
- **ADR-018:** the cookie flags work through the proxy. The frontend must call the API through the proxy (same origin), not on nginx's port: a same-site request on another port is refused by the CSRF check.
- **ADR-028: changed, and decided.** The layers stay (Symfony's stateless check, `SameSite=Strict`, our refusal of `Origin: null`), but the check runs in one `kernel.request` listener for every state-changing `/api/` request instead of `#[IsCsrfTokenValid]` on each controller:
  - the attribute runs too late to protect the login, and it requires a token value in the request, which the frontend would have to send for nothing;
  - one listener cannot be forgotten on a new endpoint.

## Limits of this test

- Only Chromium was tested. Safari and Firefox were not.
- The PHPUnit tests use Symfony's mock session storage, not PostgreSQL; the database side was checked by hand on the running stack (above).
- The 30-day limit itself (the login time checked on every request, ADR-018) was not built yet; only the cookie and garbage-collection lifetimes were set. Built in phase 2 (`LoginAgeListener`).
- Throttling was tested per username and IP, all from one IP. Several IPs and a shared IP (NAT) were not, and production behind a reverse proxy needs trusted proxies for the per-IP limits to mean anything (see [Throttling](#2-throttling)).
- The timing was measured with a few requests in dev mode, as a check of the source, not as a benchmark. The PHPUnit tests use lower hasher parameters, so they cannot check it.
- Production behind a reverse proxy (trusted proxies, HTTPS, `Secure` cookie) was not tested.

## How to reproduce

With the stack running (`docker compose up`, `npm start`) and a user in the database:

```bash
curl -i -c jar.txt -H 'Origin: http://localhost:5173' -H 'Content-Type: application/json' -d '{"username":"…","password":"…"}' http://localhost:5173/api/login
```

```bash
curl -i -b jar.txt http://localhost:5173/api/me
```

```bash
curl -i -b jar.txt -H 'Origin: http://localhost:5173' -X POST http://localhost:5173/api/logout
```

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H 'Origin: https://evil.example' -X POST http://localhost:5173/api/logout
```

The sessions table: `docker compose exec database psql -U zentask -d zentask -c 'SELECT sess_id, to_timestamp(sess_lifetime) FROM sessions'`.

The PHPUnit tests: `docker compose exec php bin/phpunit tests/Api`.

## Appendix: the browser check

Run with Node and Playwright (`npm install playwright`, then `node auth-browser.cjs`). It needs the stack, the Vite dev server and the user `anette.black` with the password `correct horse battery`.

```js
// Phase 2 verification in Chromium, through the Vite dev server's proxy (docs/analysis/05).
// Needs: docker compose up, npm start, and a user anette.black / "correct horse battery".
const {chromium} = require('playwright');

const APP = 'http://localhost:5173';
const OTHER = 'http://127.0.0.1:5173'; // another origin, and another site, serving the same app
const credentials = {username: 'anette.black', password: 'correct horse battery'};

async function call(page, method, path, body) {
  return page.evaluate(
    async ({url, method, body}) => {
      const response = await fetch(url, {
        method,
        credentials: 'include',
        headers: body ? {'Content-Type': 'application/json'} : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      return {status: response.status, body: await response.text()};
    },
    {url: APP + path, method, body}
  );
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const sent = [];
  page.on('request', async (request) => {
    if (request.url().includes('/api/')) {
      const h = await request.allHeaders();
      sent.push(
        `${request.method()} ${new URL(request.url()).pathname} origin=${h.origin} sec-fetch-site=${h['sec-fetch-site']} cookie=${h.cookie ? 'yes' : 'no'}`
      );
    }
  });

  await page.goto(APP + '/manifest.json'); // a static file: the SPA would reload while Vite optimizes dependencies
  console.log('login   ', JSON.stringify(await call(page, 'POST', '/api/login', credentials)));
  const cookie = (await context.cookies(APP)).find((c) => c.name === 'PHPSESSID');
  console.log(
    'cookie  ',
    JSON.stringify({
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
      days: Math.round((cookie.expires - Date.now() / 1000) / 86400),
    })
  );
  console.log('me      ', JSON.stringify(await call(page, 'GET', '/api/me')));
  console.log('js sees ', JSON.stringify(await page.evaluate(() => document.cookie)));

  // Another origin tries the same with the user's cookie in the browser.
  const other = await context.newPage();
  await other.goto(OTHER + '/manifest.json');
  const fromOther = await other.evaluate(async (url) => {
    try {
      const r = await fetch(url + '/api/logout', {method: 'POST', credentials: 'include'});
      return {status: r.status};
    } catch (e) {
      return {error: String(e)};
    }
  }, APP);
  console.log('other origin fetch logout', JSON.stringify(fromOther));
  await other.setContent(
    `<form method="post" action="${APP}/api/logout" enctype="text/plain"><input name="a" value="b"></form>`
  );
  const [formResponse] = await Promise.all([
    other.waitForResponse((r) => r.url().endsWith('/api/logout')),
    other.evaluate(() => document.forms[0].submit()),
  ]);
  console.log('other origin form logout', formResponse.status());
  console.log('me after the attempts', JSON.stringify(await call(page, 'GET', '/api/me')));

  console.log('logout  ', JSON.stringify(await call(page, 'POST', '/api/logout')));
  console.log('me      ', JSON.stringify(await call(page, 'GET', '/api/me')));
  console.log('\nrequests as sent by the browser:\n' + sent.join('\n'));
  await browser.close();
})();
```
