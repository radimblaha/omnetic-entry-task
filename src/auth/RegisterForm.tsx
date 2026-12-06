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
import {createRegisterSchema, type RegisterValues} from './schemas';
import {startSession} from './session';

const FIELDS = ['username', 'password'] as const;

/**
 * The registration form, with the rules as hints under the fields (ADR-021). The backend's field
 * errors, such as a taken username, go under their fields like the form's own; too many attempts
 * above the form; other failures into a toast (ADR-026). Registering logs in (ADR-019), so it
 * opens the list.
 */
export function RegisterForm() {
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
    setError,
    formState: {errors, isSubmitting},
  } = useForm<RegisterValues>({
    resolver: zodResolver(createRegisterSchema(t)),
    defaultValues: {username: '', password: ''},
  });

  const registration = useMutation({
    mutationFn: api.register,
    // Its state holds the password; dropped as soon as the form is gone, not after 5 minutes.
    gcTime: 0,
    onSuccess: async (user) => {
      startSession(queryClient, user);
      await navigate({to: '/'});
    },
    onError: (error) => {
      if (isTooManyAttempts(error)) {
        return;
      }
      if (isApiError(error) && error.status === 422) {
        const fields = FIELDS.filter((field) => error.fieldErrors[field] !== undefined);
        fields.forEach((field, index) => {
          // The first field to correct gets the focus, as with the form's own errors.
          setError(
            field,
            {type: 'server', message: error.fieldErrors[field]},
            {shouldFocus: index === 0}
          );
        });
        if (fields.length > 0) {
          return;
        }
      }
      showError(t(errorToastKey(error)));
    },
  });

  return (
    // The schema's output, trimmed and normalized, is what `handleSubmit` passes on.
    <form
      noValidate
      onSubmit={(event) => {
        // A new attempt: the message about the previous one goes, also when this one is not sent.
        registration.reset();
        void handleSubmit(async (values) => {
          // Awaited, so that `isSubmitting` lasts until the answer; `onError` handles a failure.
          await registration.mutateAsync(values).catch(() => {});
        })(event);
      }}
    >
      {isTooManyAttempts(registration.error) && (
        <p role="alert" className={cx('mb-4', errorText)}>
          {t('auth.tooManyAttempts')}
        </p>
      )}
      <TextField
        label={t('auth.username')}
        hint={t('register.usernameHint')}
        autoComplete="username"
        required
        error={errors.username?.message}
        {...register('username')}
      />
      <PasswordField
        label={t('auth.password')}
        hint={t('register.passwordHint')}
        autoComplete="new-password"
        required
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" fullWidth disabled={isSubmitting || registration.isPending}>
        {t('register.submit')}
        <ForwardIcon />
      </Button>
    </form>
  );
}

function isTooManyAttempts(error: unknown) {
  return isApiError(error) && error.status === 429;
}
