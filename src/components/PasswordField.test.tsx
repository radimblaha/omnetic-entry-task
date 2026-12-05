import {fireEvent, render, screen} from '@testing-library/react';
import '../i18n/i18n';
import {PasswordField} from './PasswordField';

describe('PasswordField', () => {
  test('hides the password until the toggle is pressed', () => {
    render(<PasswordField label="Password" />);

    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', {name: 'Show password'}));
    expect(input).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', {name: 'Hide password'}));
    expect(input).toHaveAttribute('type', 'password');
  });

  test('shows the error under the field and links it to the input', () => {
    render(<PasswordField label="Password" error="The field is mandatory" />);

    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('The field is mandatory');
  });

  test('the toggle does not submit the form', () => {
    const onSubmit = jest.fn((event: {preventDefault: () => void}) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <PasswordField label="Password" />
      </form>
    );

    fireEvent.click(screen.getByRole('button', {name: 'Show password'}));
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
