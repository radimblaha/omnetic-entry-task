// Routes, code-based (ADR-016). The paths follow the prototype's screens.
import type {QueryClient} from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import {AppLayout} from './pages/AppLayout';
import {EditTodoPage} from './pages/EditTodoPage';
import {LoginPage} from './pages/LoginPage';
import {NewTodoPage} from './pages/NewTodoPage';
import {NotFoundPage} from './pages/NotFoundPage';
import {RegisterPage} from './pages/RegisterPage';
import {TodoDetailPage} from './pages/TodoDetailPage';
import {TodoListPage} from './pages/TodoListPage';

export interface RouterContext {
  queryClient: QueryClient;
}

const rootRoute = createRootRouteWithContext<RouterContext>()({
  notFoundComponent: NotFoundPage,
});

/**
 * The login page's search parameters: `loggedOut` shows "You've been logged out" (ADR-018).
 * Anything else in the address is dropped.
 */
export type LoginSearch = {loggedOut?: true};

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: (search: Record<string, unknown>): LoginSearch => {
    const valid: LoginSearch = {};
    if (search.loggedOut === true) {
      valid.loggedOut = true;
    }
    return valid;
  },
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  component: RegisterPage,
});

// The pages that need a login. Phase 2 adds the auth guard here, as a `beforeLoad` that
// redirects to `/login` (ADR-016).
const protectedRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'protected',
  component: AppLayout,
});

const todoListRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/',
  component: TodoListPage,
});

const newTodoRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/new',
  component: NewTodoPage,
});

const todoDetailRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/todos/$key',
  component: TodoDetailPage,
});

const editTodoRoute = createRoute({
  getParentRoute: () => protectedRoute,
  path: '/todos/$key/edit',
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
