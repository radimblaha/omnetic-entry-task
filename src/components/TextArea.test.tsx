import {render, screen} from '@testing-library/react';
import {TextArea} from './TextArea';

test('TextArea shows the error under the field and links it to the textarea', () => {
  render(<TextArea label="Description" error="The text is too long" />);

  const textarea = screen.getByLabelText('Description');
  expect(textarea.tagName).toBe('TEXTAREA');
  expect(textarea).toHaveAttribute('aria-invalid', 'true');
  expect(textarea).toHaveAccessibleDescription('The text is too long');
});
