import {act, fireEvent, render, screen} from '@testing-library/react';
import '../i18n/i18n';
import {ToastProvider, useToast} from './Toast';

function FailingAction() {
  const {showError} = useToast();
  return <button onClick={() => showError('The task could not be saved.')}>Save</button>;
}

function renderWithToasts() {
  render(
    <ToastProvider>
      <FailingAction />
    </ToastProvider>
  );
}

// Radix also copies the text into a visually hidden live region for screen readers, so the
// message is looked for inside the toast's list item.
function toast() {
  return screen.queryByRole('listitem');
}

test('shows an error message', () => {
  renderWithToasts();

  fireEvent.click(screen.getByRole('button', {name: 'Save'}));
  expect(toast()).toHaveTextContent('The task could not be saved.');
});

test('closes the toast with its close button', () => {
  renderWithToasts();
  fireEvent.click(screen.getByRole('button', {name: 'Save'}));

  fireEvent.click(screen.getByRole('button', {name: 'Close'}));
  expect(toast()).not.toBeInTheDocument();
});

test('closes the toast on its own after a while', () => {
  jest.useFakeTimers();
  try {
    renderWithToasts();
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));

    act(() => jest.advanceTimersByTime(5000));
    expect(toast()).not.toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

function ThreeFailures() {
  const {showError} = useToast();
  // All three land in the same batch of state updates. React may compute the first one at once,
  // so it takes three to show that the others get their own IDs too.
  return (
    <button
      onClick={() => {
        showError('The task could not be saved.');
        showError('The list could not be loaded.');
        showError('The task could not be deleted.');
      }}
    >
      Save all
    </button>
  );
}

test('closing one toast leaves the others, also when they were shown together', () => {
  render(
    <ToastProvider>
      <ThreeFailures />
    </ToastProvider>
  );
  fireEvent.click(screen.getByRole('button', {name: 'Save all'}));
  expect(screen.getAllByRole('listitem')).toHaveLength(3);

  fireEvent.click(screen.getAllByRole('button', {name: 'Close'})[1]);
  const left = screen.getAllByRole('listitem');
  expect(left).toHaveLength(2);
  expect(left[0]).toHaveTextContent('The task could not be saved.');
  expect(left[1]).toHaveTextContent('The task could not be deleted.');
});

test('useToast() outside the provider says what is missing', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<FailingAction />)).toThrow('<ToastProvider>');
  jest.restoreAllMocks();
});
