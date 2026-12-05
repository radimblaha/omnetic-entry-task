import {fireEvent, render, screen} from '@testing-library/react';
import {Button} from './Button';

test('does not submit a form unless it is a submit button', () => {
  const onSubmit = jest.fn((event: {preventDefault: () => void}) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button>Cancel</Button>
      <Button type="submit">Create task</Button>
    </form>
  );

  fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', {name: 'Create task'}));
  expect(onSubmit).toHaveBeenCalledTimes(1);
});
