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

test('useToast() outside the provider says what is missing', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<FailingAction />)).toThrow('<ToastProvider>');
  jest.restoreAllMocks();
});
