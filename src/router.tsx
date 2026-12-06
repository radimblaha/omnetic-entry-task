// Routes, code-based (ADR-016). The paths follow the prototype's screens.
import type {QueryClient} from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  notFound,
  redirect,
  type RouterHistory,
} from '@tanstack/react-router';
import {isApiError, isUnauthorized} from './api/client';
import {meQueryOptions} from './auth/session';
import {AppLayout} from './pages/AppLayout';
import {EditTodoPage} from './pages/EditTodoPage';
import {LoginPage} from './pages/LoginPage';
import {NewTodoPage} from './pages/NewTodoPage';
import {NotFoundCard, NotFoundPage} from './pages/NotFoundPage';
import {RegisterPage} from './pages/RegisterPage';
import {LoadingPage, StartupErrorPage} from './pages/StartupErrorPage';
import {TodoDetailPage} from './pages/TodoDetailPage';
import {TodoListPage} from './pages/TodoListPage';
import {TodoLoadError, TodoLoading} from './pages/TodoLoadError';
import {todoListQueryOptions, todoQueryOptions} from './todos/queries';

export interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  notFoundComponent: NotFoundPage,
  // The session check failed with a network error or a 5xx (ADR-026). No route below sets an
  // `errorComponent`, and the router has no default one, so such errors end up here.
  errorComponent: StartupErrorPage,
});

// Every route below checks the session in its `beforeLoad`, so each shows the loading page while
// that takes long (the router's `pendingMs`). On the root route it would not show: the router
// takes the pending component of the first route that is still loading, which is the child
// (`offerPending` in router-core's `load-client.ts`).

/** The login and registration pages are for logged-out users; a logged-in one gets the list. */
async function redirectIfLoggedIn({context}: {context: RouterContext}) {
  try {
    await context.queryClient.ensureQueryData(meQueryOptions);
  } catch (error) {
    if (isUnauthorized(error)) {
      return;
    }
    throw error;
  }
  throw redirect({to: '/'});
}

/**
 * The login page's search parameters: `loggedOut` shows "You've been logged out" (ADR-018), and
 * `redirect` is the page to open after login (ADR-016). Other values are ignored.
 */
export type LoginSearch = {loggedOut?: true; redirect?: string};

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  // Both keys are always returned, `undefined` when missing or invalid: the router puts the
  // result over the raw parameters, so a key left out would keep its raw value (`?loggedOut=yes`).
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    loggedOut: search.loggedOut === true ? true : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: redirectIfLoggedIn,
  pendingComponent: LoadingPage,
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  beforeLoad: redirectIfLoggedIn,
  pendingComponent: LoadingPage,
  component: RegisterPage,
});

/**
 * The pages that need a login (ADR-016). Without a session they open the login page, which
 * returns to the page after login. The user is asked for once and kept (`meQueryOptions`); it is
 * put into the route context, where the pages read it (`useCurrentUser`).
 */
const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  beforeLoad: async ({context, location}) => {
    try {
      const user = await context.queryClient.ensureQueryData(meQueryOptions);
      return {user};
    } catch (error) {
      if (isUnauthorized(error)) {
        // `href` is the path with the search and the hash, without the origin.
        throw redirect({to: '/login', search: {redirect: location.href}});
      }
      throw error;
    }
  },
  pendingComponent: LoadingPage,
  component: AppLayout,
});

// The pages with todos load them in their `loader`, so they show at once with their data. While
// that takes long (the router's `pendingMs`), "Loading…" shows in the card; when it fails, the
// error does too (ADR-026), inside the layout. A 401 ends the session (the query client's
// handler); the session check of `protectedRoute` keeps its own error page, the root's.

const todoListRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/',
  loader: ({context}) => context.queryClient.query(todoListQueryOptions),
  pendingComponent: TodoLoading,
  errorComponent: TodoLoadError,
  component: TodoListPage,
});

const newTodoRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/new',
  component: NewTodoPage,
});

/**
 * Loads one todo for its detail or edit page. A 404 (another user's todo, a deleted one, a key in
 * another form, ADR-031) shows the not-found card inside the layout.
 */
async function loadTodo({context, params}: {context: RouterContext; params: {key: string}}) {
  try {
    await context.queryClient.query(todoQueryOptions(params.key));
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      throw notFound();
    }
    throw error;
  }
}

const todoDetailRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/todos/$key',
  loader: loadTodo,
  pendingComponent: TodoLoading,
  errorComponent: TodoLoadError,
  notFoundComponent: NotFoundCard,
  component: TodoDetailPage,
});

const editTodoRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/todos/$key/edit',
  loader: loadTodo,
  pendingComponent: TodoLoading,
  errorComponent: TodoLoadError,
  notFoundComponent: NotFoundCard,
  component: EditTodoPage,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  protectedRoute.addChildren([todoListRoute, newTodoRoute, todoDetailRoute, editTodoRoute]),
]);

/** `history` is for tests; the app uses the browser's. */
export function createAppRouter(context: RouterContext, history?: RouterHistory) {
  return createRouter({routeTree, context, history});
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
