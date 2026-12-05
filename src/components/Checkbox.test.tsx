import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {Checkbox} from './Checkbox';

function Controlled() {
  const [done, setDone] = useState(false);
  return (
    <Checkbox
      aria-label="Complete Lunch with Eddie"
      checked={done}
      onChange={() => setDone(!done)}
    />
  );
}

test('toggles when clicked', () => {
  render(<Controlled />);

  const checkbox = screen.getByRole('checkbox', {name: 'Complete Lunch with Eddie'});
  expect(checkbox).not.toBeChecked();

  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();

  fireEvent.click(checkbox);
  expect(checkbox).not.toBeChecked();
});

test('toggles from its label', () => {
  render(
    <label>
      <Checkbox />
      Mark as completed
    </label>
  );

  fireEvent.click(screen.getByText('Mark as completed'));
  expect(screen.getByRole('checkbox', {name: 'Mark as completed'})).toBeChecked();
});
