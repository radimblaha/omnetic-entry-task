# Forms with the React Compiler

Whether React Hook Form and Zod, as [ADR-027](../decisions.md#adr-027-form-validation-with-zod-and-react-hook-form) decides, work in code compiled by the React Compiler, which the scaffold runs in both Vite and Jest. This is item 5 of "Verify first" in phase 2 of the [implementation plan](../plan.md#phase-2-authentication).

## The question

ADR-027 decides: each form's rules are a Zod schema, React Hook Form manages the form state, and `zodResolver` from `@hookform/resolvers` connects the two. Field errors from the API are shown on their field like the frontend's own errors. It left two points to check during implementation, because the documentation lookup had run out of quota:

- how React Hook Form sets a server error on a field, and that validating on submit is its default,
- that it works with the React Compiler.

The forms depend on four things from React Hook Form: errors under the field, checked on submit ([ADR-026](../decisions.md#adr-026-form-errors-error-toasts-and-unsaved-changes)); a server error such as a taken username on its field; whether the form is submitting; and whether the form was changed, which the unsaved-changes dialog asks (ADR-026).

The compiler is a real risk, not a formality. It memoizes values and JSX in each component and reuses them while their inputs keep the same identity. A library that changes an object without changing its identity ("interior mutability") then shows stale output, with no error. Earlier the same day, the compiler silently broke one of our own components. So the question was answered by running compiled code, not only by reading.

## What the documentation says

Only what was read for this analysis, on 2026-12-05.

**React** ([`incompatible-library` lint rule](https://react.dev/reference/eslint-plugin-react-hooks/lints/incompatible-library)):

- "Some libraries use patterns that aren't supported by React. When the linter detects usages of these APIs from a known list, it flags them under this rule. This means that React Compiler can automatically skip over components that use these incompatible APIs, in order to avoid breaking your app."
- The page's invalid example is React Hook Form's `watch`: `const value = watch('field'); // Interior mutability`. The valid alternative is `useWatch({control, name: 'field'})`.
- It names no other React Hook Form API.

**The compiler's known list**, read in the installed `babel-plugin-react-compiler` 1.0.0 (`node_modules/babel-plugin-react-compiler/dist/index.js`, function `defaultModuleTypeProvider`): for `react-hook-form` it lists only `useForm().watch`, with the comment "Only the `watch()` function returned by react-hook-form's `useForm()` API is incompatible" and the message "React Hook Form's `useForm()` API returns a `watch()` function which cannot be memoized safely." When it sees that call, the compiler stops with this description: "This API returns functions which cannot be memoized without leading to stale UI. To prevent this, by default React Compiler will skip memoizing this component/hook. However, you may see issues if values from this API are passed to other components/hooks that are memoized". The list is matched by type, so it only recognizes `watch` on the value that `useForm` imported from `react-hook-form` returns.

**React Hook Form documentation:**

- [`useForm`](https://react-hook-form.com/docs/useform): `mode` defaults to `onSubmit` and `reValidateMode` to `onChange`, so fields are validated on submit and, after a submit, again on every change. The page does not mention the React Compiler. It says: "In a future major release, the `useForm` return value will be memoized to optimize performance."
- [`setError`](https://react-hook-form.com/docs/useform/seterror): the error appears as `errors[name].message`, with `type` as "An identifier for the error source". "This method will not persist the associated input error if the input passes `register`'s associated rules." The page's own server-error example uses `root.serverError`, not a field.
- [`formState`](https://react-hook-form.com/docs/useform/formstate): `isSubmitting` "stays `true` only while the promise returned by your `onSubmit` handler is pending". `formState` "is wrapped with a Proxy", so a value must be read during render to be tracked; the page shows destructuring the values before use as the correct pattern.
- [`reset`](https://react-hook-form.com/docs/useform/reset): the `keepFieldsRef` option ("Since v7.60.0 Preserve the internal field references (registered inputs)") is "Useful when you want to reset form values without causing inputs to unmount and remount." The page does not mention the compiler.

**React Hook Form issues and releases:**

- Issue [#12298, "Correct behaviour for apps using react-compiler"](https://github.com/react-hook-form/react-hook-form/issues/12298), opened in October 2024. The reporter ran the library's own test suite compiled and wrote that the failures are "not limited to `watch`". Users in the thread report problems with `reset`, `getFieldState`, a `Controller`'s `field.onChange` after `form.reset()` on 7.75, and `handleSubmit` that "wasn't receiving the updated form values". One user "added the `"use no memo;"` directive to all components that have a `useForm` hook". A maintainer closed it on 17 October 2026: "React Compiler support has been implemented in v8 and is now available in the latest beta."
- Pull request [#12309](https://github.com/react-hook-form/react-hook-form/pull/12309) added a task that runs the unit tests compiled. It was merged into a separate `react-complier` branch, not the main one.
- [Releases](https://github.com/react-hook-form/react-hook-form/releases): `v8.0.0-beta.5` (23 October 2026 on npm) lists "Improve React Compiler compatibility and add full test coverage with React Compiler" and "Update reference stability for selected `useForm` methods to support React Compiler". The notes of the stable `v7.92.0` (11 November 2026) do not mention the compiler.

So React Hook Form 7, the stable line, does not claim to support the compiler. Its maintainers point to the 8.0 beta.

**Zod advisory** ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)): memory exhaustion when an array schema without a length limit validates a large array. Affected versions "< 4.6.6", patched in "4.6.6". The project uses 4.6.7.

## Setup

| Package or tool               | Version                                                |
| ----------------------------- | ------------------------------------------------------ |
| `react`, `react-dom`          | 19.2.0                                                 |
| `babel-plugin-react-compiler` | 1.0.0                                                  |
| `react-hook-form`             | 7.92.0                                                 |
| `@hookform/resolvers`         | 7.0.12                                                 |
| `zod`                         | 4.6.7                                                  |
| `vite`                        | 6.4.6, with `@vitejs/plugin-react` 4.7.0               |
| Jest                          | 29.7.0, `jest-environment-jsdom` 29.7.0 (jsdom 20.0.3) |
| `@testing-library/react`      | 16.3.0                                                 |
| Chromium                      | 158.0.8127.36 (headless, driven by Playwright 1.63.0)  |
| Node.js                       | 22.23.5                                                |

The three form packages were the latest stable releases on npm on 2026-12-05. They are added with a caret range, as `package.json` lists the other dependencies. `npm audit` reports 22 moderate findings, all from `glob` ([GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g)) in the Jest and ESLint tooling, the same 22 as before the three packages were added. None concerns them.

The compiler runs on our own source only: Jest's default `transformIgnorePatterns` skips `node_modules` (`jest-config`, `build/Defaults.js`), and `@vitejs/plugin-react` excludes `/node_modules/` from its Babel transform (`dist/index.js`). So what is compiled is the component that uses React Hook Form, as in the app; the library itself runs as published.

## Method

1. **One form, compiled.** A sign-up-like form with a username (`TextField`) and a password (`PasswordField`), a Zod schema (username at least 3 characters, password required), `zodResolver`, default values, and a status line that shows `isDirty`. The submit button shows `isSubmitting`. Its submit handler awaits a "server", which can answer with an error for the username, set with `setError('username', {type: 'server', message})`.
2. **In Jest**, as the permanent test [`src/forms/reactHookForm.test.tsx`](../../src/forms/reactHookForm.test.tsx). Its first test checks that the form really was compiled: the component's source must contain the compiler's cache call, `(0, _compilerRuntime.c)(n)`. Every other check waits for a change after the first render, so output the compiler wrongly reused would leave old text on screen and fail.
3. **Would the test notice a break?** Variants of the same test file, run once and not kept ([appendix D](#appendix-d-the-variants-of-the-permanent-test)):
   - the compiler turned off in `babel.config.js`;
   - the form resets itself once after mounting (`reset()` in an effect, as when loading data into a form), compiled, then with `"use no memo"`, then with `reset(values, {keepFieldsRef: true})`;
   - `const form = useForm(...)` and reading `form.formState.errors…` instead of destructuring;
   - `useForm` wrapped in a custom hook and `watch()` used for the status line, in two shapes: `watch('username') !== '' || …` and `const current = watch()` with `current.username !== '' || …`.
4. **Patterns reported as broken**, in a separate Jest experiment, each compiled and with `"use no memo"`: `reset()` then typing and submitting; `watch()` from a custom hook and directly from `useForm`; the `values` option arriving after the form mounted. The file is in [appendix C](#appendix-c-the-jest-experiment).
5. **In Chromium, on a production build.** The same form, a form with `reset()` (without and with `keepFieldsRef`) and the custom-hook `watch()` on a temporary page, `/rhf-check` ([appendix A](#appendix-a-the-temporary-page)). `npm run build`, `npx vite preview`, then a Playwright script ([appendix B](#appendix-b-the-playwright-script)) types, submits and reads the result, the accessible description as Chromium's accessibility tree computes it. The server answers after 800 ms; the username `taken` is taken. For comparison, the same page was built with the compiler plugin removed from `vite.config.ts`. The page ran under `StrictMode`, as the app does. It was removed afterwards and is not committed.
6. **Was the page compiled?** The built bundle was searched for each component. The first build showed two of the forms without the compiler's cache: they set `document.title` in the submit handler, and the compiler logged "Modifying a variable defined outside a component or hook is not allowed" and skipped them, while the build passed. After moving that line into a function outside the components, all of them were compiled, which the bundle shows (`const t=ze.c(27)` at the start of the sign-up form). This is why the Jest test checks that its form is compiled.

## Results

### Jest

All four tests of `src/forms/reactHookForm.test.tsx` pass, compiled:

| Check                                                                                                         | Result |
| ------------------------------------------------------------------------------------------------------------- | ------ |
| The form is compiled (the compiler cache call is in its source)                                               | Passes |
| Typing `ab` re-renders the form (status "Changed") but shows no error and no `aria-invalid`                   | Passes |
| After submit, "Use at least 3 characters." under the username, as its accessible description; submit not run  | Passes |
| Typing `abc` after the submit removes the username error at once; the password error stays                    | Passes |
| During the async submit the button reads "Saving" and is disabled; submit gets both values                    | Passes |
| The server error "This username is already taken." under the username, `aria-invalid`, accessible description | Passes |
| Changing the username afterwards removes the server error                                                     | Passes |
| `isDirty` goes from false to true and back to false for each field when its value is restored                 | Passes |

The variants ("would it fail when broken"):

| Variant                                           | Guard test | The other 3 tests                                  |
| ------------------------------------------------- | ---------- | -------------------------------------------------- |
| Compiler turned off in `babel.config.js`          | Fails      | Pass                                               |
| `reset()` once after mount, compiled              | Passes     | **All 3 fail**                                     |
| `reset()` once after mount, `"use no memo"`       | Fails      | Pass                                               |
| `reset(values, {keepFieldsRef: true})`, compiled  | Passes     | Pass                                               |
| `form.formState.errors…` instead of destructuring | Passes     | Pass                                               |
| `watch()` from a custom hook, both shapes         | Passes     | Pass (see below why this does not mean it is safe) |

With the compiled `reset()` variant, the three tests fail with: the status stays "Unchanged" after typing, submit is never called with the typed values (`Expected: {"password": "correct horse battery staple", "username": "zentasker"}`), and the same status failure in the `isDirty` test.

The separate experiment:

| Pattern                                                     | Compiled                                                                               | `"use no memo"`                |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------ |
| `reset()`, then type `ab`, submit, type `second`, submit    | `isDirty` stays false after typing; the handler is never called, not even for `second` | Works: `{"username":"second"}` |
| The same with `reset(undefined, {keepFieldsRef: true})`     | Works: `{"username":"second"}`                                                         | not run                        |
| `watch('username')` from a custom hook, rendered as a child | **Stale**: "Hello " after typing `zentasker`                                           | Works: "Hello zentasker"       |
| `watch('username')` straight from `useForm`                 | Works: the compiler skipped the component (not compiled)                               | n/a                            |
| `values` option set after mount, then edit, restore, submit | Works: "Changed", "Unchanged", `{"username":"edited"}`                                 | not run                        |

### Chromium, production build

38 checks. With the compiler, 34 pass and 4 fail; without it, all 38 pass. The 4 failures are the two broken patterns, as in Jest:

```text
Chromium 158.0.8127.36
PASS  after typing "ab": state: "Changed"
PASS  after typing "ab": username aria-invalid: null
PASS  after typing "ab": error shown: 0
PASS  after submit: username aria-invalid: "true"
PASS  after submit: username description: "Use at least 3 characters."
PASS  after submit: password description: "The field is mandatory"
PASS  after typing "abc": username aria-invalid: null
PASS  after typing "abc": username description: ""
PASS  after typing "abc": password description: "The field is mandatory"
PASS  while the server answers: button text: "Saving"
PASS  while the server answers: button disabled: true
PASS  after the server error: username aria-invalid: "true"
PASS  after the server error: username description: "This username is already taken."
PASS  after the server error: password aria-invalid: null
PASS  after the server error: button text: "Save"
PASS  after the server error: button disabled: false
PASS  after changing the username: server error shown: 0
PASS  after changing the username: aria-invalid: null
PASS  valid submit: submitted values: "submitted {\"username\":\"zentasker\",\"password\":\"correct horse battery staple\"}"
PASS  fresh form: state: "Unchanged"
PASS  username "r": state: "Changed"
PASS  username "" again: state: "Unchanged"
PASS  password "x": state: "Changed"
PASS  password "" again: state: "Unchanged"
PASS  Reset form: "first" typed: state: "Changed"
PASS  Reset form: after reset(): input value: ""
PASS  Reset form: after reset(): state: "Unchanged"
FAIL  Reset form: "second" typed after reset(): state: "Unchanged"
FAIL  Reset form: submit after reset(): page title: "Zentask"
FAIL  Reset form: submit after reset(): error shown: 1
PASS  Reset form with keepFieldsRef: "first" typed: state: "Changed"
PASS  Reset form with keepFieldsRef: after reset(): input value: ""
PASS  Reset form with keepFieldsRef: after reset(): state: "Unchanged"
PASS  Reset form with keepFieldsRef: "second" typed after reset(): state: "Changed"
PASS  Reset form with keepFieldsRef: submit after reset(): page title: "Reset form with keepFieldsRef submitted {\"nickname\":\"second\"}"
PASS  Reset form with keepFieldsRef: submit after reset(): error shown: 0
FAIL  watch() from a custom hook: echo: "City: "
PASS  page errors: ""
4 failed
```

"page title: Zentask" means the submit handler never ran. "error shown: 1" is the length error, shown although the input holds the valid `second`: the form still validates the value from before the typing.

### Why `reset()` breaks

Our reading of the compiled output and of React Hook Form's source (`dist/index.esm.mjs` of 7.92.0); the mechanism is our reasoning, the symptoms above are observed:

- The compiler memoizes `register('username')` on the identity of `register`, which React Hook Form keeps stable. So `register` runs on the first render only, and its `ref` callback keeps the same identity, so React does not call it again either.
- React Hook Form expects `register` to run on every render. `reset()` without `keepFieldsRef` empties its list of fields (`_fields = {}`, `_names.mount = new Set()`) and relies on the next render to register them again.
- Compiled, they are never registered again. The input's `onChange` looks the field up and ignores the event when it is missing (`const field = get(_fields, name); if (field) {…}`), so the typed value never reaches the form state. `isDirty` stays false, and every submit validates the reset value.
- `keepFieldsRef: true` keeps the list. The `values` option of `useForm` resets with `keepFieldsRef: true` itself (in `useForm`'s effect for `props.values`), which is why it works.

This matches the reports in issue #12298 (`reset`, `handleSubmit` without the updated values, `Controller` after `form.reset()`), though we did not see their code.

### Why the `watch()` result depends on the code's shape

The compiler only knows `watch` when it comes straight from `useForm`. From a custom hook, it is an unknown function: where its result goes straight into JSX, the compiler caches it on the identity of `watch`, which never changes, so the text stays as on the first render. Where the result is first compared (`watch('username') !== ''`), the comparison runs on every render and the output is correct. So a passing test does not show that such code is safe.

`npm run lint` does flag `watch` taken straight from `useForm` (`react-hooks/incompatible-library`, a warning, so the lint still passes), but not the custom-hook case and not `reset()`.

## Conclusions and the effect on ADR-027

- **Answered:** validation on submit is React Hook Form's default (`mode: 'onSubmit'`), and after a submit each change validates the field again (`reValidateMode: 'onChange'`). `setError('username', {type: 'server', message})` puts a server error on the field, where our field components show it through the `error` prop and link it as the input's accessible description. Changing the field validates it with the schema again, which clears the server error.
- **Works compiled, in Jest and in Chromium:** `useForm` with `zodResolver`, `register` on our `TextField` and `PasswordField`, `handleSubmit` with an async handler, `setError`, and `formState.errors`, `isDirty` and `isSubmitting`, destructured. These are what the login, registration and todo forms need as planned. Also in Jest: the `values` option and reading `form.formState` without destructuring.
- **Broken compiled, in Jest and in Chromium:** `reset()` without `keepFieldsRef` makes the form ignore the user's input from then on, silently. `watch()` used where the compiler does not recognize it shows stale values. Neither is caught by the build or by `npm run lint`.
- **Not supported upstream:** React Hook Form 7 does not claim compiler support; the maintainers point to the 8.0 beta.

So ADR-027's assumption that React Hook Form "works with the React Compiler" holds for the APIs the forms are planned to use, and not for React Hook Form as a whole. This analysis does not change the decision. How to guard against the broken patterns is open; the options, for the owner to decide:

1. **Keep React Hook Form 7 and the compiler, with rules:** no `reset()` without `keepFieldsRef: true` (or load data through the `values` option); `useWatch` instead of `watch`; no custom hook that hides `useForm`'s `watch`. Enforced by review, and by adding a `reset()` case to the permanent test.
2. **Opt the form components out of the compiler** with the `"use no memo"` directive, as users in issue #12298 do. Forms would behave as React Hook Form expects; the small forms lose the compiler's memoization (our reasoning: the cost should be negligible for four small forms; not measured).
3. **Use React Hook Form 8 beta**, which claims compiler support. It is a beta, and it removes `watch(callback)`.
4. **Drop React Hook Form** for own form code with Zod only, the alternative ADR-027 considered.

## The decision

The owner chose option 2: every component that calls `useForm` starts with `"use no memo"`, with a comment saying why. The reasons and the options weighed are in [ADR-027](../decisions.md#adr-027-form-validation-with-zod-and-react-hook-form).

The permanent test was changed to match: its form carries the directive and the comment, and resets itself once after mounting, the pattern that broke when compiled. Its first test now checks that the form is left out of the compiler and that `TextField` and `PasswordField` are compiled. All four tests pass; with the directive removed, all four fail. The tables above describe the test as it was during the check, compiled and without the reset.

## Limits

- Chromium only; Firefox and Safari were not run. The compiler's output is the same JavaScript for every browser, so the result is not expected to differ (our reasoning, untested).
- Only text and password inputs with `register`. Not tested: `Controller` and `useController`, `useFieldArray`, `useFormContext`, `useWatch`, `useFormState`, `getFieldState`, `trigger`, `setValue`, `resetField`, and the `form` object passed to a child component, which the compiler's warning names as a risk.
- The `values` option and the `form.formState` access were checked in Jest only.
- One version of each package. A compiler or React Hook Form update can change the result; the permanent test runs again on each `npm test` and checks that its form is still compiled.
- The React Hook Form 8 beta was not tested.
- The Vite dev server was not tested; it runs the same Babel plugin as the build.
- jsdom 20 computes the accessible description in Jest; the browser check reads Chromium's own accessibility tree.

## How to reproduce

The Jest test is part of the suite:

```bash
npm ci --ignore-scripts
npx jest src/forms/reactHookForm.test.tsx
```

To check that it fails without the compiler, remove `'babel-plugin-react-compiler'` from `plugins` in `babel.config.js` and run it with `--no-cache`. Only the first test fails.

For the experiment, save the file from [appendix C](#appendix-c-the-jest-experiment) as `src/forms/patterns.test.tsx` and run `npx jest src/forms/patterns.test.tsx`. For a variant, apply its change from [appendix D](#appendix-d-the-variants-of-the-permanent-test) to a copy of the test in `src/forms/` and run that copy. Delete them afterwards.

For the browser check, Playwright with Chromium must be installed outside the project (`require('playwright')` must resolve). Then:

```bash
# Add the temporary page (appendix A) and the change to src/index.tsx, then:
npm run build
npx vite preview --port 4173 --strictPort &
node rhf-check.js http://localhost:4173   # appendix B, saved outside the repository
# Without the compiler: remove the plugin from vite.config.ts, build into another directory
# (npx vite build --outDir /tmp/build-nocompiler), and serve it on port 4174 with
# npx vite preview --port 4174 --outDir /tmp/build-nocompiler.
```

Remove the page and the `src/index.tsx` change afterwards.

## Appendix A: the temporary page

`src/RhfCheckPage.tsx`:

```tsx
// Temporary page for the browser check, not part of the repository: the form of
// src/forms/reactHookForm.test.tsx, plus the two patterns that break under the compiler.
import {zodResolver} from '@hookform/resolvers/zod';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {Button} from './components/Button';
import {PasswordField} from './components/PasswordField';
import {TextField} from './components/TextField';

const schema = z.object({
  username: z.string().min(3, 'Use at least 3 characters.'),
  password: z.string().min(1, 'The field is mandatory'),
});

type Values = z.infer<typeof schema>;

/** Shows what was submitted; a function, as the compiler skips a component that sets a global. */
function announce(text: string) {
  document.title = text;
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function SignUpForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: {errors, isDirty, isSubmitting},
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {username: '', password: ''},
  });

  return (
    <form
      noValidate
      aria-label="Sign up"
      onSubmit={handleSubmit(async (values) => {
        // The "server": answers after 800 ms; the username "taken" is taken.
        await wait(800);
        if (values.username === 'taken') {
          setError('username', {type: 'server', message: 'This username is already taken.'});
        } else {
          announce(`submitted ${JSON.stringify(values)}`);
        }
      })}
    >
      <TextField label="Username" {...register('username')} error={errors.username?.message} />
      <PasswordField label="Password" {...register('password')} error={errors.password?.message} />
      <p role="status" aria-label="Sign up state">
        {isDirty ? 'Changed' : 'Unchanged'}
      </p>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving' : 'Save'}
      </Button>
    </form>
  );
}

const resetSchema = z.object({nickname: z.string().min(3, 'Use at least 3 characters.')});
type ResetValues = z.infer<typeof resetSchema>;

/** `reset()` without `keepFieldsRef`, the pattern that the Jest experiment found broken. */
function ResetForm({keepFieldsRef}: {keepFieldsRef: boolean}) {
  const {register, handleSubmit, reset, formState} = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {nickname: ''},
  });
  const {errors, isDirty} = formState;
  const name = keepFieldsRef ? 'Reset form with keepFieldsRef' : 'Reset form';

  return (
    <form
      noValidate
      aria-label={name}
      onSubmit={handleSubmit((values) => {
        announce(`${name} submitted ${JSON.stringify(values)}`);
      })}
    >
      <TextField
        label={`Nickname (${name})`}
        {...register('nickname')}
        error={errors.nickname?.message}
      />
      <p role="status" aria-label={`${name} state`}>
        {isDirty ? 'Changed' : 'Unchanged'}
      </p>
      <Button onClick={() => reset(undefined, keepFieldsRef ? {keepFieldsRef} : {})}>
        Reset {name}
      </Button>
      <Button type="submit">Save {name}</Button>
    </form>
  );
}

function useHiddenForm() {
  return useForm<{city: string}>({defaultValues: {city: ''}});
}

/** `watch()` from a custom hook, which the compiler does not recognize as React Hook Form's. */
function WatchHidden() {
  const {register, watch} = useHiddenForm();
  return (
    <div>
      <TextField label="City" {...register('city')} />
      <p role="status" aria-label="City echo">
        City: {watch('city')}
      </p>
    </div>
  );
}

export function RhfCheckPage() {
  return (
    <main className="p-6">
      <SignUpForm />
      <ResetForm keepFieldsRef={false} />
      <ResetForm keepFieldsRef />
      <WatchHidden />
    </main>
  );
}
```

The change to `src/index.tsx` that shows it at `/rhf-check`:

```diff
--- a/src/index.tsx
+++ b/src/index.tsx
@@ -6,14 +6,19 @@ import {createQueryClient} from './api/queryClient';
 import {createAppRouter} from './router';
 import './i18n/i18n';
 import './index.css';
+import {RhfCheckPage} from './RhfCheckPage';

 const queryClient = createQueryClient();
 const router = createAppRouter({queryClient});

 createRoot(document.getElementById('root')!).render(
   <StrictMode>
-    <QueryClientProvider client={queryClient}>
-      <RouterProvider router={router} />
-    </QueryClientProvider>
+    {window.location.pathname === '/rhf-check' ? (
+      <RhfCheckPage />
+    ) : (
+      <QueryClientProvider client={queryClient}>
+        <RouterProvider router={router} />
+      </QueryClientProvider>
+    )}
   </StrictMode>
 );
```

## Appendix B: the Playwright script

`rhf-check.js`, run with Node.js from a directory outside the repository:

```js
// Drives the temporary /rhf-check page of a production build in Chromium.
// Usage: node rhf-check.js [base URL], with `npx vite preview` running.
const {chromium} = require('playwright');

const base = process.argv[2] ?? 'http://localhost:4173';
let failures = 0;

function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${JSON.stringify(actual)}`);
}

/** The accessible description as Chromium computes it, from its accessibility tree. */
async function description(page, locator) {
  const cdp = await page.context().newCDPSession(page);
  const {node} = await cdp.send('DOM.describeNode', {
    objectId: (
      await cdp.send('Runtime.evaluate', {
        expression: `document.getElementById(${JSON.stringify(await locator.getAttribute('id'))})`,
      })
    ).result.objectId,
  });
  const {nodes} = await cdp.send('Accessibility.getPartialAXTree', {
    backendNodeId: node.backendNodeId,
    fetchRelatives: false,
  });
  await cdp.detach();
  return nodes[0].description?.value ?? '';
}

const settle = (page) => page.waitForTimeout(100);

(async () => {
  const browser = await chromium.launch();
  console.log(`Chromium ${browser.version()}`);
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  // --- Sign-up form: validation on submit -----------------------------------------------------
  await page.goto(`${base}/rhf-check`);
  const form = page.getByRole('form', {name: 'Sign up'});
  const username = form.getByLabel('Username');
  const password = form.getByLabel('Password', {exact: true});
  const state = page.getByRole('status', {name: 'Sign up state'});
  const save = form.getByRole('button', {name: /^(Save|Saving)$/});

  await username.fill('ab');
  await settle(page);
  check('after typing "ab": state', await state.textContent(), 'Changed');
  check(
    'after typing "ab": username aria-invalid',
    await username.getAttribute('aria-invalid'),
    null
  );
  check(
    'after typing "ab": error shown',
    await page.getByText('Use at least 3 characters.').count(),
    0
  );

  await save.click();
  await page.getByText('Use at least 3 characters.').waitFor();
  check('after submit: username aria-invalid', await username.getAttribute('aria-invalid'), 'true');
  check(
    'after submit: username description',
    await description(page, username),
    'Use at least 3 characters.'
  );
  check(
    'after submit: password description',
    await description(page, password),
    'The field is mandatory'
  );

  await username.fill('abc');
  await settle(page);
  check(
    'after typing "abc": username aria-invalid',
    await username.getAttribute('aria-invalid'),
    null
  );
  check('after typing "abc": username description', await description(page, username), '');
  check(
    'after typing "abc": password description',
    await description(page, password),
    'The field is mandatory'
  );

  // --- Server error and isSubmitting ----------------------------------------------------------
  await username.fill('taken');
  await password.fill('correct horse battery staple');
  await save.click();
  await settle(page);
  check('while the server answers: button text', await save.textContent(), 'Saving');
  check('while the server answers: button disabled', await save.isDisabled(), true);
  await page.getByText('This username is already taken.').waitFor();
  check(
    'after the server error: username aria-invalid',
    await username.getAttribute('aria-invalid'),
    'true'
  );
  check(
    'after the server error: username description',
    await description(page, username),
    'This username is already taken.'
  );
  check(
    'after the server error: password aria-invalid',
    await password.getAttribute('aria-invalid'),
    null
  );
  check('after the server error: button text', await save.textContent(), 'Save');
  check('after the server error: button disabled', await save.isDisabled(), false);

  await username.fill('taken2');
  await settle(page);
  check(
    'after changing the username: server error shown',
    await page.getByText('This username is already taken.').count(),
    0
  );
  check(
    'after changing the username: aria-invalid',
    await username.getAttribute('aria-invalid'),
    null
  );

  await username.fill('zentasker');
  await save.click();
  await page.waitForFunction(() => document.title.startsWith('submitted'));
  check(
    'valid submit: submitted values',
    await page.title(),
    'submitted {"username":"zentasker","password":"correct horse battery staple"}'
  );

  // --- isDirty -------------------------------------------------------------------------------
  await page.reload();
  check('fresh form: state', await state.textContent(), 'Unchanged');
  await username.fill('r');
  await settle(page);
  check('username "r": state', await state.textContent(), 'Changed');
  await username.fill('');
  await settle(page);
  check('username "" again: state', await state.textContent(), 'Unchanged');
  await password.fill('x');
  await settle(page);
  check('password "x": state', await state.textContent(), 'Changed');
  await password.fill('');
  await settle(page);
  check('password "" again: state', await state.textContent(), 'Unchanged');

  // --- reset(), without and with keepFieldsRef -----------------------------------------------
  for (const name of ['Reset form', 'Reset form with keepFieldsRef']) {
    await page.reload();
    const resetForm = page.getByRole('form', {name, exact: true});
    const nickname = resetForm.getByLabel(`Nickname (${name})`);
    const resetState = page.getByRole('status', {name: `${name} state`, exact: true});
    await nickname.fill('first');
    await settle(page);
    check(`${name}: "first" typed: state`, await resetState.textContent(), 'Changed');
    await resetForm.getByRole('button', {name: `Reset ${name}`, exact: true}).click();
    await settle(page);
    check(`${name}: after reset(): input value`, await nickname.inputValue(), '');
    check(`${name}: after reset(): state`, await resetState.textContent(), 'Unchanged');
    await nickname.fill('second');
    await settle(page);
    check(
      `${name}: "second" typed after reset(): state`,
      await resetState.textContent(),
      'Changed'
    );
    await resetForm.getByRole('button', {name: `Save ${name}`, exact: true}).click();
    await page.waitForTimeout(300);
    check(
      `${name}: submit after reset(): page title`,
      await page.title(),
      `${name} submitted {"nickname":"second"}`
    );
    check(
      `${name}: submit after reset(): error shown`,
      await resetForm.getByText('Use at least 3 characters.').count(),
      0
    );
  }

  // --- watch() from a custom hook -------------------------------------------------------------
  await page.reload();
  await page.getByLabel('City', {exact: true}).fill('Lisbon');
  await settle(page);
  check(
    'watch() from a custom hook: echo',
    await page.getByRole('status', {name: 'City echo'}).textContent(),
    'City: Lisbon'
  );

  check('page errors', errors.join(' | '), '');
  await browser.close();
  console.log(`${failures} failed`);
})();
```

## Appendix C: the Jest experiment

```tsx
// Patterns reported as broken under the React Compiler, each compiled and with "use no memo".
// Run once for the analysis; not part of the repository.
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {zodResolver} from '@hookform/resolvers/zod';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {TextField} from '../components/TextField';

const schema = z.object({username: z.string().min(3, 'Use at least 3 characters.')});
type Values = z.infer<typeof schema>;
const options = {resolver: zodResolver(schema), defaultValues: {username: ''}};

// --- A: reset() then type then submit -------------------------------------------------------
type ResetProps = {onValid: (v: Values) => void; keepFieldsRef?: boolean};

function ResetCompiled({onValid, keepFieldsRef}: ResetProps) {
  const {register, handleSubmit, reset, formState} = useForm<Values>(options);
  const {errors, isDirty} = formState;
  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      <TextField label="Username" {...register('username')} error={errors.username?.message} />
      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
      <button type="button" onClick={() => reset(undefined, keepFieldsRef ? {keepFieldsRef} : {})}>
        Reset
      </button>
      <button type="submit">Save</button>
    </form>
  );
}

function ResetUncompiled({onValid, keepFieldsRef}: ResetProps) {
  'use no memo';
  const {register, handleSubmit, reset, formState} = useForm<Values>(options);
  const {errors, isDirty} = formState;
  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      <TextField label="Username" {...register('username')} error={errors.username?.message} />
      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
      <button type="button" onClick={() => reset(undefined, keepFieldsRef ? {keepFieldsRef} : {})}>
        Reset
      </button>
      <button type="submit">Save</button>
    </form>
  );
}

describe.each([
  ['compiled', ResetCompiled, false],
  ['use no memo', ResetUncompiled, false],
  ['compiled, keepFieldsRef', ResetCompiled, true],
])('A reset() (%s)', (_name, Form, keepFieldsRef) => {
  test('typing after reset() is submitted and validated', async () => {
    const onValid = jest.fn();
    render(<Form onValid={onValid} keepFieldsRef={keepFieldsRef} />);
    const input = screen.getByLabelText('Username');
    fireEvent.change(input, {target: {value: 'first'}});
    fireEvent.click(screen.getByRole('button', {name: 'Reset'}));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Unchanged'));

    fireEvent.change(input, {target: {value: 'ab'}});
    const dirtyAfterReset = screen.getByRole('status').textContent;
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    await new Promise((r) => setTimeout(r, 50));
    const err = screen.queryByText('Use at least 3 characters.');

    fireEvent.change(input, {target: {value: 'second'}});
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    await new Promise((r) => setTimeout(r, 50));
    console.log(
      `A ${_name}: isDirty after typing "ab" -> ${dirtyAfterReset}; error for "ab" shown: ${!!err}; ` +
        `onValid calls: ${JSON.stringify(onValid.mock.calls.map((c) => c[0]))}`
    );
    expect(dirtyAfterReset).toBe('Changed');
    expect(err).not.toBeNull();
    expect(onValid).toHaveBeenLastCalledWith({username: 'second'}, expect.anything());
  });
});

// --- B: watch() hidden from the compiler behind a custom hook --------------------------------
function useSignUpForm() {
  return useForm<Values>(options);
}

function WatchHiddenCompiled() {
  const {register, watch} = useSignUpForm();
  return (
    <>
      <TextField label="Username" {...register('username')} />
      <p role="status">Hello {watch('username')}</p>
    </>
  );
}

function WatchHiddenUncompiled() {
  'use no memo';
  const {register, watch} = useSignUpForm();
  return (
    <>
      <TextField label="Username" {...register('username')} />
      <p role="status">Hello {watch('username')}</p>
    </>
  );
}

function WatchDirect() {
  const {register, watch} = useForm<Values>(options);
  return (
    <>
      <TextField label="Username" {...register('username')} />
      <p role="status">Hello {watch('username')}</p>
    </>
  );
}

describe.each([
  ['custom hook, compiled', WatchHiddenCompiled],
  ['custom hook, use no memo', WatchHiddenUncompiled],
  ['useForm directly (compiler bails out)', WatchDirect],
])('B watch() (%s)', (_name, Form) => {
  test('shows the typed value', async () => {
    render(<Form />);
    fireEvent.change(screen.getByLabelText('Username'), {target: {value: 'zentasker'}});
    await new Promise((r) => setTimeout(r, 20));
    console.log(`B ${_name}: status = "${screen.getByRole('status').textContent}"`);
    expect(screen.getByRole('status')).toHaveTextContent('Hello zentasker');
  });
});

// --- C: the `values` prop (data loaded after the form mounted) --------------------------------
function ValuesForm({values, onValid}: {values?: Values; onValid: (v: Values) => void}) {
  const {register, handleSubmit, formState} = useForm<Values>({...options, values});
  const {errors, isDirty} = formState;
  return (
    <form noValidate onSubmit={handleSubmit(onValid)}>
      <TextField label="Username" {...register('username')} error={errors.username?.message} />
      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
      <button type="submit">Save</button>
    </form>
  );
}

test('C values prop (compiled): typing after new values arrive', async () => {
  const onValid = jest.fn();
  const {rerender} = render(<ValuesForm onValid={onValid} />);
  rerender(<ValuesForm onValid={onValid} values={{username: 'loaded'}} />);
  const input = screen.getByLabelText('Username');
  await waitFor(() => expect(input).toHaveValue('loaded'));
  fireEvent.change(input, {target: {value: 'edited'}});
  const dirty = screen.getByRole('status').textContent;
  fireEvent.change(input, {target: {value: 'loaded'}});
  const dirtyBack = screen.getByRole('status').textContent;
  fireEvent.change(input, {target: {value: 'edited'}});
  fireEvent.click(screen.getByRole('button', {name: 'Save'}));
  await waitFor(() => expect(onValid).toHaveBeenCalled());
  console.log(
    `C compiled=${/_compilerRuntime\.c\)\(\d+\)/.test(ValuesForm.toString())}: dirty after edit=${dirty}, after restore=${dirtyBack}, submitted=${JSON.stringify(onValid.mock.calls[0][0])}`
  );
  expect(dirty).toBe('Changed');
  expect(dirtyBack).toBe('Unchanged');
  expect(onValid.mock.calls[0][0]).toEqual({username: 'edited'});
});

test('which components were compiled', () => {
  for (const [name, f] of Object.entries({
    ResetCompiled,
    ResetUncompiled,
    WatchHiddenCompiled,
    WatchHiddenUncompiled,
    WatchDirect,
  })) {
    console.log(`${name}: compiled = ${/_compilerRuntime\.c\)\(\d+\)/.test(f.toString())}`);
  }
});
```

## Appendix D: the variants of the permanent test

Each variant is a change to `src/forms/reactHookForm.test.tsx`, run once.

`reset()` once after mount:

```diff
--- reactHookForm.test.tsx
+++ variantReset.test.tsx
@@ -7,6 +7,7 @@
 // Background and results: docs/analysis/06-forms-with-the-react-compiler.md.
 import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
 import {zodResolver} from '@hookform/resolvers/zod';
+import {useEffect} from 'react';
 import {useForm} from 'react-hook-form';
 import {z} from 'zod';
 import '../i18n/i18n';
@@ -29,11 +30,15 @@
     register,
     handleSubmit,
     setError,
+    reset,
     formState: {errors, isDirty, isSubmitting},
   } = useForm<Values>({
     resolver: zodResolver(schema),
     defaultValues: {username: '', password: ''},
   });
+  useEffect(() => {
+    reset({username: '', password: ''});
+  }, [reset]);

   return (
     <form
```

The same with `"use no memo"`: add `'use no memo';` as the first line of `SignUpForm`. The same with `keepFieldsRef`: `reset({username: '', password: ''}, {keepFieldsRef: true});`.

`form.formState` without destructuring:

```diff
--- reactHookForm.test.tsx
+++ variantFormObject.test.tsx
@@ -25,15 +25,11 @@
 type SubmitResult = {usernameError?: string};

 function SignUpForm({submit}: {submit: (values: Values) => Promise<SubmitResult>}) {
-  const {
-    register,
-    handleSubmit,
-    setError,
-    formState: {errors, isDirty, isSubmitting},
-  } = useForm<Values>({
+  const form = useForm<Values>({
     resolver: zodResolver(schema),
     defaultValues: {username: '', password: ''},
   });
+  const {register, handleSubmit, setError} = form;

   return (
     <form
@@ -45,11 +41,11 @@
         }
       })}
     >
-      <TextField label="Username" {...register('username')} error={errors.username?.message} />
-      <PasswordField label="Password" {...register('password')} error={errors.password?.message} />
-      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
-      <Button type="submit" disabled={isSubmitting}>
-        {isSubmitting ? 'Saving' : 'Save'}
+      <TextField label="Username" {...register('username')} error={form.formState.errors.username?.message} />
+      <PasswordField label="Password" {...register('password')} error={form.formState.errors.password?.message} />
+      <p role="status">{form.formState.isDirty ? 'Changed' : 'Unchanged'}</p>
+      <Button type="submit" disabled={form.formState.isSubmitting}>
+        {form.formState.isSubmitting ? 'Saving' : 'Save'}
       </Button>
     </form>
   );
```

`watch()` from a custom hook, in a comparison:

```diff
--- reactHookForm.test.tsx
+++ variantWatchCompare.test.tsx
@@ -24,16 +24,21 @@
 /** What the "server" answers: nothing, or an error for the username field. */
 type SubmitResult = {usernameError?: string};

+function useSignUpForm() {
+  return useForm<Values>({
+    resolver: zodResolver(schema),
+    defaultValues: {username: '', password: ''},
+  });
+}
+
 function SignUpForm({submit}: {submit: (values: Values) => Promise<SubmitResult>}) {
   const {
     register,
     handleSubmit,
     setError,
-    formState: {errors, isDirty, isSubmitting},
-  } = useForm<Values>({
-    resolver: zodResolver(schema),
-    defaultValues: {username: '', password: ''},
-  });
+    formState: {errors, isSubmitting},
+    watch,
+  } = useSignUpForm();

   return (
     <form
@@ -47,7 +52,7 @@
     >
       <TextField label="Username" {...register('username')} error={errors.username?.message} />
       <PasswordField label="Password" {...register('password')} error={errors.password?.message} />
-      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
+      <p role="status">{watch('username') !== '' || watch('password') !== '' ? 'Changed' : 'Unchanged'}</p>
       <Button type="submit" disabled={isSubmitting}>
         {isSubmitting ? 'Saving' : 'Save'}
       </Button>
```

The second shape replaces the status line with `{current.username !== '' || current.password !== '' ? 'Changed' : 'Unchanged'}`, after `const current = watch();`.
