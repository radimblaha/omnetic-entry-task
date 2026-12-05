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

  test('shows the hint under the field as its description', () => {
    render(<TextField label="Username" hint="3–32 characters" />);

    const input = screen.getByLabelText('Username');
    expect(input).toHaveAccessibleDescription('3–32 characters');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  test('describes the field with the error first, then the hint', () => {
    render(<TextField label="Username" hint="3–32 characters" error="The field is mandatory" />);

    expect(screen.getByLabelText('Username')).toHaveAccessibleDescription(
      'The field is mandatory 3–32 characters'
    );
  });

  test('marks a required field without turning on the browser validation', () => {
    render(<TextField label="Username" required />);

    // The `*` is hidden from screen readers, so it is not part of the field's name.
    const input = screen.getByRole('textbox', {name: 'Username'});
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).not.toHaveAttribute('required');
  });

  test('keeps a given description, after the error', () => {
    render(
      <>
        <TextField label="Username" error="The field is mandatory" aria-describedby="rules" />
        <p id="rules">Letters and digits.</p>
      </>
    );

    expect(screen.getByLabelText('Username')).toHaveAccessibleDescription(
      'The field is mandatory Letters and digits.'
    );
  });

  test('keeps a given aria-invalid when it has no error of its own', () => {
    render(<TextField label="Username" aria-invalid="true" />);

    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true');
  });

  test('keeps a given id', () => {
    render(<TextField id="username" label="Username" />);

    expect(screen.getByLabelText('Username')).toHaveAttribute('id', 'username');
  });
});
