# Router: TanStack Router or React Router

Which router to use for the Zentask frontend. The data fetching is already decided: TanStack Query ([ADR-005](../decisions.md#adr-005-data-fetching-with-tanstack-query)). This analysis combines what published comparisons look at with our own measurements on the scaffold.

## The candidates

Package data from the npm registry and the npm downloads API, read on 2026-12-03.

|                                     | React Router                                                                                                                                                                                                                                                                                    | TanStack Router                                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Version tested                      | 8.5.3, published 2026-11-24 ([registry](https://registry.npmjs.org/react-router))                                                                                                                                                                                                               | 1.170.46, published 2026-10-22 ([registry](https://registry.npmjs.org/@tanstack%2freact-router))             |
| Release history                     | 7.0.0 in November 2024, 8.0.0 in June 2026 ([registry](https://registry.npmjs.org/react-router))                                                                                                                                                                                                | 1.0.0 in December 2023, still 1.x ([registry](https://registry.npmjs.org/@tanstack%2freact-router))          |
| Downloads, 2026-11-26 to 2026-12-02 | `react-router` 78.9 million ([npm API](https://api.npmjs.org/downloads/point/2026-11-26:2026-12-02/react-router)); `react-router-dom` 56.5 million ([npm API](https://api.npmjs.org/downloads/point/2026-11-26:2026-12-02/react-router-dom)), older versions only, since v8 removed the package | 29.9 million ([npm API](https://api.npmjs.org/downloads/point/2026-11-26:2026-12-02/@tanstack/react-router)) |
| Peer dependencies                   | React 19.2.7 or newer ([8.5.3 manifest](https://registry.npmjs.org/react-router/8.5.3))                                                                                                                                                                                                         | React 18 or 19 ([1.170.46 manifest](https://registry.npmjs.org/@tanstack%2freact-router/1.170.46))           |
| Node engines                        | 22.22.0 or newer ([8.5.3 manifest](https://registry.npmjs.org/react-router/8.5.3))                                                                                                                                                                                                              | 20.19 or newer ([1.170.46 manifest](https://registry.npmjs.org/@tanstack%2freact-router/1.170.46))           |

React Router 8 shipped on 17 June 2026. According to [InfoQ](https://www.infoq.com/news/2026/08/react-route-v8/), it is ESM-only, requires "Node 22.22.0+, React 19.2.7+, and Vite 7+" (Vite 7 for framework mode), removes the `react-router-dom` package (DOM APIs move to `react-router/dom`), turns middleware on by default, and commits to "a predictable yearly release cadence".

React Router has three modes: declarative, data and framework. Framework mode "wraps Data Mode with a Vite plugin" and adds type safety, code splitting and SPA, SSR or static rendering ([modes](https://github.com/remix-run/react-router/blob/main/docs/start/modes.md)). We have a Vite single-page app with an existing scaffold, so the comparison uses **data mode**. For TanStack Router we use **code-based routing** (`createRoute`); file-based routing was not tested.

## What published comparisons look at

| Source                                                                                                                          | Criteria                                                                                                                                                                                                        | Bundle size given                                                 | Verdict (short quote)                                                              |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| [Better Stack](https://betterstack.com/community/guides/scaling-nodejs/tanstack-router-vs-react-router/) (updated January 2026) | route definition, type safety and DX, data loading and caching, navigation and links, error handling, performance and bundle size, tooling, migration, learning curve, search params, code splitting, community | TanStack ~45 KB, React Router ~20 KB, minified; no method given   | depends on "your project's specific requirements, team expertise"                  |
| [PkgPulse](https://www.pkgpulse.com/blog/tanstack-router-vs-react-router-v7-2026) (updated March 2026)                          | downloads, type safety, search params, data loading, SSR, file-based routing, link type safety, devtools, migration, package health                                                                             | TanStack ~40 KB, React Router v7 ~32 KB; no method given          | "For a standalone React SPA, TanStack Router's type safety is genuinely superior." |
| [DevToolbox](https://devtoolbox.blog/tanstack-router-vs-react-router-v7-2026/) (June 2026)                                      | type safety, bundle size, data loading, migration cost, verdict by app type                                                                                                                                     | TanStack ~14 KB, React Router v7 ~12 KB, gzipped; no method given | "TanStack Router wins for client-heavy SPAs and dashboards"                        |

The three articles agree that TanStack Router has stronger type safety and that React Router is more widespread and better for server rendering. Their bundle size figures contradict each other and none says how they were measured, so we measured ourselves.

## Our method

The same small app was built three times, on a copy of the scaffold with its own `tsconfig.json`, `.eslintrc.json` and Vite config (React Compiler included):

- **baseline:** no router library, a manual switch on `window.location.pathname`;
- **rr:** React Router 8.5.3, data mode (`createBrowserRouter`, `RouterProvider`, a loader that redirects to `/login`);
- **tsr:** TanStack Router 1.170.46, code-based routing (`createRootRouteWithContext`, `beforeLoad` that redirects to `/login`).

The app has a login page, a protected layout, a list of 20 todos and a detail page with a `todoId` parameter. The screens themselves are shared, router-agnostic components, so the differences come from the router. Measured with Node 22.23.5, Vite 6.4.6, TypeScript 5.9.3, React 19.3.1 and Chromium through Playwright, on one machine with 4 CPUs. The code is in the [appendix](#appendix-the-code).

## Results

### 1. Fit with the scaffold

- **React Router 8 needs a React bump.** The scaffold's lockfile has React 19.2.0; React Router 8 needs 19.2.7 or newer. `package.json` also pins React in `overrides`, so both places change. This is a patch-level bump.
- **React Router 8 does not type-check with the scaffold's `tsconfig.json`.** It uses `"module": "commonjs"` and `"moduleResolution": "node"`, which cannot read the package's `exports`:

  ```text
  src/exp/rr.tsx(3,83): error TS2307: Cannot find module 'react-router' or its corresponding type declarations.
    There are types at '…/node_modules/react-router/dist/production/index.d.ts', but this result could not be resolved under your current 'moduleResolution' setting. Consider updating to 'node16', 'nodenext', or 'bundler'.
  src/exp/rr.tsx(4,30): error TS2307: Cannot find module 'react-router/dom' or its corresponding type declarations.
  ```

  With `"module": "esnext"` and `"moduleResolution": "bundler"` the whole project, scaffold included, type-checks without errors. That is the setting Vite projects normally use, but it is a change to the provided config.

- **TanStack Router works with the scaffold as it is:** no React bump, no `tsconfig.json` change.
- **ESLint:** both variants pass the scaffold's ESLint config with no warnings.

### 2. Type safety

Each variant got a file with the same three deliberate mistakes ([code](#mistakes)): a wrong parameter name, a typo in a link path, and a link to the detail page without the `todoId` parameter. Result of `tsc`:

| Mistake                                             | React Router                               | TanStack Router                                                                                  |
| --------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Wrong parameter name (`todoID` instead of `todoId`) | not caught (the value is just `undefined`) | `Property 'todoID' does not exist on type '{ todoId: string; }'`                                 |
| Typo in a link path (`/todoz`)                      | not caught                                 | `Type '"/todoz"' is not assignable to type '"." \| "/login" \| "/" \| "/todos/$todoId" \| ".."'` |
| Link to `/todos/$todoId` without the parameter      | not caught (`/todos/` is a valid string)   | `Property 'params' is missing …`                                                                 |

In React Router's data mode, `useParams()` returns `Readonly<Params<string>>` (from our `tsc` output), and the package defines `Params` as `{ readonly [key in Key]: string | undefined }`, so any name is accepted and every value may be `undefined`. A link's `to` is a plain string. React Router's route type generation is marked for framework mode only ([type safety](https://github.com/remix-run/react-router/blob/main/docs/explanation/type-safety.md), [modes](https://github.com/remix-run/react-router/blob/main/docs/start/modes.md)), which we do not use. TanStack Router knows the route tree at compile time, so a broken link or parameter is a compile error.

### 3. Bundle size

All JavaScript of the production build:

| Variant         | Raw       | gzip      | brotli   | Router cost (gzip) |
| --------------- | --------- | --------- | -------- | ------------------ |
| baseline        | 222.4 KiB | 69.1 KiB  | 59.6 KiB |                    |
| React Router    | 323.6 KiB | 101.4 KiB | 88.0 KiB | +32.3 KiB          |
| TanStack Router | 300.7 KiB | 96.7 KiB  | 84.4 KiB | +27.6 KiB          |

For scale: the current scaffold app (i18next, styled-components and the rest) builds to 106.6 KiB gzip. TanStack Router is 4.7 KiB gzip smaller. Neither number matches any of the articles above, which is why we measured. Sizes were identical across repeated builds.

### 4. Build time

Three production builds per variant: baseline 1354, 1450 and 1484 ms; React Router 1750, 2002 and 1623 ms; TanStack Router 1768, 1684 and 1571 ms. The two routers are within noise of each other.

### 5. Runtime performance

First render: time from the start of navigation until the login form is in the DOM, with Chromium headless and the app served by `vite preview`. Median of 30 page loads, without throttling and with the CPU slowed down 4×, measured in two separate runs:

| Variant         | 1× CPU, run 1 | 1× CPU, run 2 | 4× slower CPU, run 1 | 4× slower CPU, run 2 |
| --------------- | ------------- | ------------- | -------------------- | -------------------- |
| baseline        | 56.1 ms       | 61.3 ms       | 175.8 ms             | 192.9 ms             |
| React Router    | 65.4 ms       | 62.9 ms       | 218.0 ms             | 213.3 ms             |
| TanStack Router | 69.4 ms       | 69.8 ms       | 257.4 ms             | 255.4 ms             |

TanStack Router renders the first screen about 5 ms later on a normal CPU and about 40 ms later on a 4× slower one, consistently in both runs, although its bundle is smaller. Our guess, not verified: its first render waits for the asynchronous route loading pipeline (`beforeLoad`, loaders).

Client-side navigation: 200 clicks between the list and a detail page. Every variant averaged 16.6–16.9 ms per navigation, which is one frame at 60 Hz, the resolution of the measurement. So each navigation finished within one frame in all three, and no difference is measurable.

## Fit with the rest of the stack

- **TanStack Query** works with both. The components can use `useQuery` alone with either router, and a loader in either router is a plain function that can call the query client (our reading, not tested here). TanStack Router's documentation shows passing the `queryClient` through the typed router context ([docs](https://github.com/tanstack/router/blob/main/docs/router/api/router/createRootRouteWithContextFunction.md)).
- **Auth guard:** React Router redirects from a loader with `throw redirect('/login')` ([docs](https://github.com/remix-run/react-router/blob/main/docs/api/utils/redirect.md)); TanStack Router does the same in `beforeLoad` with `throw redirect({to: '/login'})` ([docs](https://github.com/tanstack/router/blob/main/docs/router/how-to/setup-authentication.md)). Both took a few lines in our test.
- **Server rendering** is not needed; the assignment asks for a Vite single-page app.

## Summary

| Criterion                       | React Router 8                                                                                                                  | TanStack Router 1                     | Better             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------ |
| Fits the scaffold as it is      | needs React ≥ 19.2.7 and a `tsconfig.json` change                                                                               | yes                                   | TanStack           |
| Type safety of links and params | none in data mode (0 of 3 mistakes caught)                                                                                      | full (3 of 3 caught)                  | TanStack           |
| Bundle size (router cost, gzip) | +32.3 KiB                                                                                                                       | +27.6 KiB                             | TanStack, slightly |
| First render                    | about 5 ms (1× CPU) to 40 ms (4× slower CPU) faster                                                                             |                                       | React Router       |
| Navigation                      | within one frame                                                                                                                | within one frame                      | equal              |
| Build time                      | within noise                                                                                                                    | within noise                          | equal              |
| Downloads per week              | 78.9 million (`react-router`)                                                                                                   | 29.9 million                          | React Router       |
| Release history                 | majors in November 2024 and June 2026; a yearly cadence announced ([InfoQ](https://www.infoq.com/news/2026/08/react-route-v8/)) | 1.x since December 2023, now at 1.170 |                    |

**Our recommendation (our judgment, not a measurement):** TanStack Router. It fits the scaffold without changes, it is slightly smaller, and its type safety turns broken links and parameters into compile errors, which matters when the project is extended live in the interview. The costs are a measurably slower first render on slow CPUs (tens of milliseconds) and a router with fewer users, judging by downloads.

## Limits

- One small app with three routes; a real app adds more routes and code, which changes the absolute numbers.
- One machine, headless Chromium, local server. The first-render difference was consistent in two runs, but the absolute values depend on the machine.
- The navigation measurement cannot resolve anything below one frame.
- TanStack Router was tested with code-based routing, without the Vite plugin or its automatic code splitting.

## Appendix: the code

### Shared screens and fake data

`src/exp/shared.tsx`:

```tsx
// Router-agnostic parts shared by all three variants: fake auth, fake data and plain UI.
import type {ReactNode} from 'react';

export interface Todo {
  id: string;
  key: string;
  title: string;
  description: string;
}

export const todos: Todo[] = Array.from({length: 20}, (_, i) => ({
  id: String(i + 1),
  key: `ZEN${String(i + 1).padStart(5, '0')}`,
  title: `Todo ${i + 1}`,
  description: `Description of todo ${i + 1}`,
}));

export const findTodo = (id: string) => todos.find((todo) => todo.id === id);

let loggedIn = false;
export const auth = {
  isAuthenticated: () => loggedIn,
  login: () => {
    loggedIn = true;
  },
  logout: () => {
    loggedIn = false;
  },
};

export function Layout({nav, children}: {nav: ReactNode; children: ReactNode}) {
  return (
    <div>
      <header>{nav}</header>
      <main>{children}</main>
    </div>
  );
}

export function LoginForm({onSubmit, footer}: {onSubmit: () => void; footer: ReactNode}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <h1>Log in</h1>
      <input name="username" aria-label="Username" />
      <input name="password" type="password" aria-label="Password" />
      <button type="submit">Log in</button>
      {footer}
    </form>
  );
}

export function TodoListView({items}: {items: {todo: Todo; link: ReactNode}[]}) {
  return (
    <ul>
      {items.map(({todo, link}) => (
        <li key={todo.id}>
          {link} <small>{todo.key}</small>
        </li>
      ))}
    </ul>
  );
}

export function TodoDetailView({todo, actions}: {todo: Todo; actions: ReactNode}) {
  return (
    <article>
      <h1 data-testid="detail-title">{todo.title}</h1>
      <p>{todo.description}</p>
      {actions}
    </article>
  );
}

export function NotFound() {
  return <h1>Not found</h1>;
}
```

### Baseline

`src/exp/baseline.tsx`:

```tsx
// Baseline: the same screens without a router library (manual pathname switch).
import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {
  Layout,
  LoginForm,
  NotFound,
  TodoDetailView,
  TodoListView,
  auth,
  findTodo,
  todos,
} from './shared';

function App() {
  const [path, setPath] = useState(window.location.pathname);
  const go = (to: string) => {
    window.history.pushState(null, '', to);
    setPath(to);
  };
  const link = (to: string, label: string) => (
    <a
      href={to}
      onClick={(event) => {
        event.preventDefault();
        go(to);
      }}
    >
      {label}
    </a>
  );
  if (path === '/login') {
    return (
      <LoginForm
        onSubmit={() => {
          auth.login();
          go('/');
        }}
        footer={link('/register', 'Register')}
      />
    );
  }
  if (!auth.isAuthenticated()) {
    return <LoginForm onSubmit={() => (auth.login(), go(path))} footer={null} />;
  }
  const nav = link('/', 'Todos');
  if (path === '/') {
    const items = todos.map((todo) => ({todo, link: link(`/todos/${todo.id}`, todo.title)}));
    return (
      <Layout nav={nav}>
        <TodoListView items={items} />
      </Layout>
    );
  }
  const match = /^\/todos\/([^/]+)$/.exec(path);
  const todo = match ? findTodo(match[1]) : undefined;
  return (
    <Layout nav={nav}>
      {todo ? <TodoDetailView todo={todo} actions={link('/', 'Back')} /> : <NotFound />}
    </Layout>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
```

### React Router

`src/exp/rr.tsx`:

```tsx
// React Router 8, data mode: createBrowserRouter + RouterProvider, loader-based auth guard.
import {createRoot} from 'react-dom/client';
import {Link, Outlet, createBrowserRouter, redirect, useNavigate, useParams} from 'react-router';
import {RouterProvider} from 'react-router/dom';
import {
  Layout,
  LoginForm,
  NotFound,
  TodoDetailView,
  TodoListView,
  auth,
  findTodo,
  todos,
} from './shared';

function LoginPage() {
  const navigate = useNavigate();
  return (
    <LoginForm
      onSubmit={() => {
        auth.login();
        void navigate('/');
      }}
      footer={<Link to="/register">Register</Link>}
    />
  );
}

function ProtectedLayout() {
  return (
    <Layout nav={<Link to="/">Todos</Link>}>
      <Outlet />
    </Layout>
  );
}

function TodoListPage() {
  const items = todos.map((todo) => ({
    todo,
    link: <Link to={`/todos/${todo.id}`}>{todo.title}</Link>,
  }));
  return <TodoListView items={items} />;
}

function TodoDetailPage() {
  const {todoId} = useParams(); // string | undefined
  const todo = todoId ? findTodo(todoId) : undefined;
  if (!todo) return <NotFound />;
  return <TodoDetailView todo={todo} actions={<Link to="/">Back</Link>} />;
}

const router = createBrowserRouter([
  {path: '/login', element: <LoginPage />},
  {
    loader: () => (auth.isAuthenticated() ? null : redirect('/login')),
    element: <ProtectedLayout />,
    children: [
      {path: '/', element: <TodoListPage />},
      {path: '/todos/:todoId', element: <TodoDetailPage />},
    ],
  },
  {path: '*', element: <NotFound />},
]);

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
```

### TanStack Router

`src/exp/tsr.tsx`:

```tsx
// TanStack Router, code-based routing: typed route tree, beforeLoad auth guard.
import {createRoot} from 'react-dom/client';
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
  useNavigate,
} from '@tanstack/react-router';
import {
  Layout,
  LoginForm,
  NotFound,
  TodoDetailView,
  TodoListView,
  auth,
  findTodo,
  todos,
} from './shared';

const rootRoute = createRootRouteWithContext<{auth: typeof auth}>()({
  component: Outlet,
  notFoundComponent: NotFound,
});

function LoginPage() {
  const navigate = useNavigate();
  return (
    <LoginForm
      onSubmit={() => {
        auth.login();
        void navigate({to: '/'});
      }}
      footer={null}
    />
  );
}

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  beforeLoad: ({context}) => {
    if (!context.auth.isAuthenticated()) {
      throw redirect({to: '/login'});
    }
  },
  component: () => (
    <Layout nav={<Link to="/">Todos</Link>}>
      <Outlet />
    </Layout>
  ),
});

const listRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/',
  component: () => {
    const items = todos.map((todo) => ({
      todo,
      link: (
        <Link to="/todos/$todoId" params={{todoId: todo.id}}>
          {todo.title}
        </Link>
      ),
    }));
    return <TodoListView items={items} />;
  },
});

const detailRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/todos/$todoId',
  component: function TodoDetailPage() {
    const {todoId} = detailRoute.useParams(); // string, typed from the path
    const todo = findTodo(todoId);
    if (!todo) return <NotFound />;
    return <TodoDetailView todo={todo} actions={<Link to="/">Back</Link>} />;
  },
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  protectedRoute.addChildren([listRoute, detailRoute]),
]);
const router = createRouter({routeTree, context: {auth}});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
```

### Mistakes

`src/exp/rr-mistakes.tsx`:

```tsx
import {Link, useParams} from 'react-router';

export function Mistakes() {
  const {todoID} = useParams(); // 1. wrong param name (route uses :todoId)
  return (
    <>
      <Link to="/todoz/1">typo in path</Link>
      {/* 2. typo in path */}
      <Link to="/todos/">missing id</Link>
      {/* 3. missing param */}
      {todoID}
    </>
  );
}
```

`src/exp/tsr-mistakes.tsx`:

```tsx
import {Link, getRouteApi} from '@tanstack/react-router';

const detail = getRouteApi('/protected/todos/$todoId');

export function Mistakes() {
  const {todoID} = detail.useParams(); // 1. wrong param name (route uses $todoId)
  return (
    <>
      <Link to="/todoz">typo in path</Link>
      {/* 2. typo in path */}
      <Link to="/todos/$todoId">missing id</Link>
      {/* 3. missing param */}
      {todoID}
    </>
  );
}
```

### Build and measurement

Each variant has an HTML entry (`baseline.html`, `rr.html`, `tsr.html`) that is the scaffold's `index.html` pointing at the variant's script. `vite.exp.config.ts`:

```ts
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

const variant = process.env.VARIANT ?? 'baseline';

export default defineConfig({
  plugins: [react({babel: {plugins: ['babel-plugin-react-compiler']}})],
  build: {outDir: `dist-${variant}`, emptyOutDir: true, rollupOptions: {input: `${variant}.html`}},
});
```

Build: `VARIANT=rr npx vite build -c vite.exp.config.ts`, then the HTML entry is renamed to `index.html` so that `vite preview` serves it. Type check: `npx tsc --project tsconfig.json --noEmit`, and with a `tsconfig.bundler.json` that extends it with `"module": "esnext", "moduleResolution": "bundler"`.

`measure-size.cjs`:

```js
// Prints raw, gzip and brotli size of all JS files in dist-<variant>/assets.
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

for (const variant of ['baseline', 'rr', 'tsr']) {
  const dir = `dist-${variant}/assets`;
  let raw = 0;
  let gzip = 0;
  let brotli = 0;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const bytes = fs.readFileSync(path.join(dir, file));
    raw += bytes.length;
    gzip += zlib.gzipSync(bytes, {level: 9}).length;
    brotli += zlib.brotliCompressSync(bytes).length;
  }
  const kib = (n) => (n / 1024).toFixed(1);
  console.log(`${variant}: raw ${kib(raw)} KiB, gzip ${kib(gzip)} KiB, brotli ${kib(brotli)} KiB`);
}
```

`perf.cjs`:

```js
// Measures first render and client-side navigation in Chromium for each built variant.
const {chromium} = require('playwright');
const {preview} = require('vite');

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

(async () => {
  const browser = await chromium.launch();
  for (const [i, variant] of ['baseline', 'rr', 'tsr'].entries()) {
    const port = 4300 + i;
    const server = await preview({
      configFile: false,
      root: process.cwd(),
      build: {outDir: `dist-${variant}`},
      preview: {port, strictPort: true},
      appType: 'spa',
    });
    const loads = [];
    const navs = [];
    for (const throttle of [1, 4]) {
      const firstRender = [];
      let navPerClick = 0;
      for (let run = 0; run < 30; run++) {
        const page = await browser.newPage();
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', {rate: throttle});
        await page.goto(`http://localhost:${port}/login`, {waitUntil: 'commit'});
        await page.waitForSelector('form button');
        firstRender.push(await page.evaluate(() => performance.now()));
        if (run === 0) {
          await page.click('form button');
          await page.waitForSelector('ul li a');
          navPerClick = await page.evaluate(async () => {
            const until = (sel) =>
              new Promise((resolve) => {
                const check = () =>
                  document.querySelector(sel) ? resolve() : requestAnimationFrame(check);
                check();
              });
            const rounds = 100;
            const start = performance.now();
            for (let r = 0; r < rounds; r++) {
              document.querySelectorAll('ul li a')[r % 20].click();
              await until('[data-testid="detail-title"]');
              [...document.querySelectorAll('a')].find((a) => a.textContent === 'Back').click();
              await until('ul li a');
            }
            return (performance.now() - start) / (rounds * 2);
          });
        }
        await page.close();
      }
      loads.push(`${throttle}x CPU: ${median(firstRender).toFixed(1)} ms`);
      navs.push(`${throttle}x CPU: ${navPerClick.toFixed(2)} ms`);
    }
    console.log(
      `${variant.padEnd(9)} first render (median of 30) ${loads.join(', ')} | navigation (avg of 200) ${navs.join(', ')}`
    );
    await new Promise((resolve) => server.httpServer.close(resolve));
  }
  await browser.close();
})();
```
