// The jsdom test environment, plus Node's own `Response` and `Headers`. jsdom does not provide
// them (in this project's tests, `Response` was "not defined"), and TanStack Router's
// `redirect()` builds a `Response` and recognizes a redirect with `instanceof Response`.
// `fetch` itself stays out: the tests replace it with a fake API (`apiMock.ts`).
import {TestEnvironment} from 'jest-environment-jsdom';

export default class JsdomWithFetchClasses extends TestEnvironment {
  constructor(...args: ConstructorParameters<typeof TestEnvironment>) {
    super(...args);
    this.global.Response = Response;
    this.global.Headers = Headers;
  }
}
