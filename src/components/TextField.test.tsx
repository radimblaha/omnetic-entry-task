import {render, screen} from '@testing-library/react';
import {TextField} from './TextField';

describe('TextField', () => {
  test('is labelled and valid without an error', () => {
    render(<TextField label="Username" />);

    const input = screen.getByLabelText('Username');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  test('shows the error under the field and links it to the input', () => {
    render(<TextField label="Username" error="The field is mandatory" />);

    const input = screen.getByLabelText('Username');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('The field is mandatory');
  });

  test('marks a required field without turning on the browser validation', () => {
    render(<TextField label="Username" required />);

    // The `*` is hidden from screen readers, so it is not part of the field's name.
    const input = screen.getByRole('textbox', {name: 'Username'});
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).not.toHaveAttribute('required');
  });

  test('keeps a given id', () => {
    render(<TextField id="username" label="Username" />);

    expect(screen.getByLabelText('Username')).toHaveAttribute('id', 'username');
  });
});
