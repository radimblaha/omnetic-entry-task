// React Hook Form, Zod and our field components, set up as the app's forms are (ADR-027).
//
// Jest transforms this file with `babel.config.js`, which runs `babel-plugin-react-compiler`.
// The form opts out of the compiler with "use no memo", as every component that calls `useForm`
// does, and resets itself once after mounting: compiled, that reset made the form ignore the
// user's input. The first test checks that the form is opted out and its fields are compiled.
// Every other check waits for a change after the first render: output the compiler wrongly
// reused from an earlier render would leave the old text on screen and fail it.
// Background and results: docs/analysis/06-forms-with-the-react-compiler.md.
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {zodResolver} from '@hookform/resolvers/zod';
import {useEffect} from 'react';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import '../i18n/i18n';
import {Button} from '../components/Button';
import {PasswordField} from '../components/PasswordField';
import {TextField} from '../components/TextField';

const schema = z.object({
  username: z.string().min(3, 'Use at least 3 characters.'),
  password: z.string().min(1, 'The field is mandatory'),
});

type Values = z.infer<typeof schema>;

/** What the "server" answers: nothing, or an error for the username field. */
type SubmitResult = {usernameError?: string};

function SignUpForm({submit}: {submit: (values: Values) => Promise<SubmitResult>}) {
  // "use no memo" keeps the React Compiler out of this component (ADR-027). React Hook Form 7
  // does not support the compiler: compiled, `register` runs on the first render only, so after
  // `reset()` the form silently ignores what the user types, and `watch()` can show stale values
  // (docs/analysis/06-forms-with-the-react-compiler.md). Neither the build nor the lint catches
  // it. The fields this component renders stay compiled.
  // TODO: remove once a React Hook Form version that supports the compiler (8.0) is adopted.
  'use no memo';

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: {errors, isDirty, isSubmitting},
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {username: '', password: ''},
  });

  // The pattern that broke the compiled form: a reset after mounting, as a form that loads its
  // values would do.
  useEffect(() => {
    reset({username: '', password: ''});
  }, [reset]);

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        const result = await submit(values);
        if (result.usernameError) {
          setError('username', {type: 'server', message: result.usernameError});
        }
      })}
    >
      <TextField label="Username" {...register('username')} error={errors.username?.message} />
      <PasswordField label="Password" {...register('password')} error={errors.password?.message} />
      <p role="status">{isDirty ? 'Changed' : 'Unchanged'}</p>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving' : 'Save'}
      </Button>
    </form>
  );
}

/** A promise the test resolves when it wants the "server" to answer. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return {promise, resolve};
}

function renderForm(submit = jest.fn(async (): Promise<SubmitResult> => ({}))) {
  render(<SignUpForm submit={submit} />);
  return {
    submit,
    username: screen.getByLabelText('Username'),
    password: screen.getByLabelText('Password'),
    status: screen.getByRole('status'),
  };
}

function type(input: HTMLElement, value: string) {
  fireEvent.change(input, {target: {value}});
}

test('the form is left out of the React Compiler, and its fields are compiled', () => {
  // A compiled component starts with `const $ = _c(n)` from `react/compiler-runtime`; Babel's
  // CommonJS transform turns the call into `(0, _compilerRuntime.c)(n)`. If the compiler were
  // off in Jest, the fields would not have it, and the tests below would not show that the
  // directive is what keeps the form working.
  const compiled = /_compilerRuntime\.c\)\(\d+\)/;
  expect(SignUpForm.toString()).not.toMatch(compiled);
  expect(TextField.toString()).toMatch(compiled);
  expect(PasswordField.toString()).toMatch(compiled);
});

test('validates on submit, not while typing, then again on every change', async () => {
  const {submit, username, password, status} = renderForm();

  type(username, 'ab');
  // The form did render again (the status changed), and still shows no error.
  expect(status).toHaveTextContent('Changed');
  expect(username).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByText('Use at least 3 characters.')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', {name: 'Save'}));

  expect(await screen.findByText('Use at least 3 characters.')).toBeInTheDocument();
  expect(username).toHaveAttribute('aria-invalid', 'true');
  expect(username).toHaveAccessibleDescription('Use at least 3 characters.');
  expect(password).toHaveAccessibleDescription('The field is mandatory');
  expect(submit).not.toHaveBeenCalled();

  // After a submit, React Hook Form validates a field again when it changes.
  type(username, 'abc');
  await waitFor(() => expect(username).not.toHaveAttribute('aria-invalid'));
  expect(username).not.toHaveAccessibleDescription();
  expect(password).toHaveAccessibleDescription('The field is mandatory');
});

test('shows a server error on its field, and is submitting until the server answers', async () => {
  const answer = deferred<SubmitResult>();
  const {submit, username, password} = renderForm(jest.fn(() => answer.promise));

  type(username, 'zentasker');
  type(password, 'correct horse battery staple');
  fireEvent.click(screen.getByRole('button', {name: 'Save'}));

  expect(await screen.findByRole('button', {name: 'Saving'})).toBeDisabled();
  expect(submit).toHaveBeenCalledWith({
    username: 'zentasker',
    password: 'correct horse battery staple',
  });

  await act(async () => answer.resolve({usernameError: 'This username is already taken.'}));

  expect(screen.getByText('This username is already taken.')).toBeInTheDocument();
  expect(username).toHaveAttribute('aria-invalid', 'true');
  expect(username).toHaveAccessibleDescription('This username is already taken.');
  expect(password).not.toHaveAttribute('aria-invalid');
  expect(screen.getByRole('button', {name: 'Save'})).toBeEnabled();

  // Changing the field validates it again with the schema, which clears the server's error.
  type(username, 'zentasker2');
  await waitFor(() => expect(username).not.toHaveAttribute('aria-invalid'));
  expect(screen.queryByText('This username is already taken.')).not.toBeInTheDocument();
});

test('is changed when a value differs from its default, and unchanged again when restored', () => {
  // The unsaved-changes dialog asks only when the form was changed (ADR-026).
  const {username, password, status} = renderForm();
  expect(status).toHaveTextContent('Unchanged');

  type(username, 'r');
  expect(status).toHaveTextContent('Changed');

  type(username, '');
  expect(status).toHaveTextContent('Unchanged');

  type(password, 'x');
  expect(status).toHaveTextContent('Changed');

  type(password, '');
  expect(status).toHaveTextContent('Unchanged');
});
