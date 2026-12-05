import {useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {CheckMark, Checkbox} from './Checkbox';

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

// jsdom applies no Tailwind CSS, so this checks the classes: with both colors on the element, the
// white background won in the built CSS and hid the white tick.
test.each([
  [true, 'bg-fill-brand', 'bg-fill-white'],
  [false, 'bg-fill-white', 'bg-fill-brand'],
])('the mark drawn as checked=%s has only its own colors', (checked, has, hasNot) => {
  const {container} = render(<CheckMark checked={checked} />);
  const mark = container.firstElementChild;

  expect(mark).toHaveClass(has);
  expect(mark).not.toHaveClass(hasNot);
});
