import {zodResolver} from '@hookform/resolvers/zod';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {useNavigate} from '@tanstack/react-router';
import {useForm} from 'react-hook-form';
import {useTranslation} from 'react-i18next';
import {api, isApiError} from '../api/client';
import {errorToastKey} from '../api/errorToast';
import {Button} from '../components/Button';
import {ForwardIcon} from '../components/icons';
import {PasswordField} from '../components/PasswordField';
import {cx, errorText} from '../components/styles';
import {TextField} from '../components/TextField';
import {useToast} from '../components/Toast';
import {safeRedirect} from './redirect';
import {createLoginSchema, type LoginValues} from './schemas';
import {startSession} from './session';

/**
 * The login form. A wrong username or password and too many attempts are shown above the form,
 * one generic message for both wrong values (ADR-019); other failures in a toast (ADR-026). After
 * login it opens `redirectTo`, the page that asked for the login, if it is one of ours (ADR-016).
 */
export function LoginForm({redirectTo}: {redirectTo?: string}) {
  // "use no memo" keeps the React Compiler out of this component (ADR-027). React Hook Form 7
  // does not support the compiler: compiled, `register` runs on the first render only, so after
  // `reset()` the form silently ignores what the user types, and `watch()` can show stale values
  // (docs/analysis/06-forms-with-the-react-compiler.md). Neither the build nor the lint catches
  // it. The fields this component renders stay compiled.
  // TODO: remove once a React Hook Form version that supports the compiler (8.0) is adopted.
  'use no memo';

  const {t} = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {showError} = useToast();

  const {
    register,
    handleSubmit,
    formState: {errors, isSubmitting},
  } = useForm<LoginValues>({
    resolver: zodResolver(createLoginSchema(t)),
    defaultValues: {username: '', password: ''},
  });

  const login = useMutation({
    mutationFn: api.login,
    // Its state holds the password; dropped as soon as the form is gone, not after 5 minutes.
    gcTime: 0,
    onSuccess: async (user) => {
      startSession(queryClient, user);
      // `href`, not `to`: the target carries its search and hash.
      await navigate({href: safeRedirect(redirectTo)});
    },
    onError: (error) => {
      if (!formErrorKey(error)) {
        showError(t(errorToastKey(error)));
      }
    },
  });
  const formError = formErrorKey(login.error);

  return (
    // The schema's output, trimmed and normalized, is what `handleSubmit` passes on.
    <form
      noValidate
      onSubmit={(event) => {
        // A new attempt: the message about the previous one goes, also when this one is not sent.
        login.reset();
        void handleSubmit(async (values) => {
          // Awaited, so that `isSubmitting` lasts until the answer; `onError` handles a failure.
          await login.mutateAsync(values).catch(() => {});
        })(event);
      }}
    >
      {formError && (
        <p role="alert" className={cx('mb-4', errorText)}>
          {t(formError)}
        </p>
      )}
      <TextField
        label={t('auth.username')}
        autoComplete="username"
        required
        error={errors.username?.message}
        {...register('username')}
      />
      <PasswordField
        label={t('auth.password')}
        autoComplete="current-password"
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" fullWidth disabled={isSubmitting || login.isPending}>
        {t('login.submit')}
        <ForwardIcon />
      </Button>
    </form>
  );
}

/** The message above the form for a failed login, or `null` when it goes into a toast. */
function formErrorKey(error: unknown): 'login.failed' | 'auth.tooManyAttempts' | null {
  if (isApiError(error) && error.status === 401) {
    return 'login.failed';
  }
  if (isApiError(error) && error.status === 429) {
    return 'auth.tooManyAttempts';
  }
  return null;
}
