import {createContext, use, useRef, useState, type ReactNode} from 'react';
import {useTranslation} from 'react-i18next';
import {Toast} from 'radix-ui';
import {cx, focusRing} from './styles';

// Error toasts for failures that do not belong to a form field: server or network errors, without
// a retry button (ADR-026). Built on the Radix toast, which announces each toast to screen
// readers, pauses its timer on hover and focus, and closes it after 5 seconds by default:
// https://www.radix-ui.com/primitives/docs/components/toast
//
// The prototype has no toast; it uses the `.menu` panel's look and the error color of `.hint`.

type ToastApi = {showError: (message: string) => void};

const ToastContext = createContext<ToastApi | null>(null);

/** Renders the toasts; put it once around the app. */
export function ToastProvider({children}: {children: ReactNode}) {
  const {t} = useTranslation();
  const [toasts, setToasts] = useState<{id: number; message: string}[]>([]);
  // In a ref, not a module-level variable: the React Compiler treats module-level variables as
  // constant and would read the counter inside the updater below, which may run only after
  // further calls have moved it on, so toasts shown together would share an ID.
  const lastId = useRef(0);

  const showError = (message: string) => {
    lastId.current += 1;
    const id = lastId.current;
    setToasts((current) => [...current, {id, message}]);
  };
  const remove = (id: number) => setToasts((current) => current.filter((toast) => toast.id !== id));

  return (
    <ToastContext value={{showError}}>
      <Toast.Provider label={t('toast.label')}>
        {children}
        {toasts.map(({id, message}) => (
          <Toast.Root
            key={id}
            onOpenChange={(open) => {
              if (!open) remove(id);
            }}
            className="flex items-start gap-3 rounded-lg bg-fill-white px-4 py-3 shadow-menu"
          >
            <Toast.Description className="flex-1 text-small text-text-danger">
              {message}
            </Toast.Description>
            <Toast.Close
              aria-label={t('toast.close')}
              className={cx('rounded-md px-1 text-text-secondary', focusRing)}
            >
              <span aria-hidden="true">×</span>
            </Toast.Close>
          </Toast.Root>
        ))}
        {/* `{hotkey}` in the label is filled in by Radix. */}
        <Toast.Viewport
          label={t('toast.viewportLabel')}
          className="fixed right-0 bottom-0 z-20 flex w-full max-w-[440px] flex-col gap-2 p-4"
        />
      </Toast.Provider>
    </ToastContext>
  );
}

/** `const {showError} = useToast(); showError(message);` Only inside `ToastProvider`. */
export function useToast() {
  const api = use(ToastContext);
  if (!api) throw new Error('useToast() needs a <ToastProvider> around it.');
  return api;
}
