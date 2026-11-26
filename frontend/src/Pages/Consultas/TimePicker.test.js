import { fireEvent, render, screen } from '@testing-library/react';
import TimePicker from './TimePicker.js';

test('lets you pick hour, minutes and morning/afternoon, returning a 24-hour value', () => {
  const onChange = jest.fn();
  render(<TimePicker value="10:00" onChange={onChange} />);

  fireEvent.change(screen.getByLabelText('Hora: hora'), { target: { value: '4' } });
  expect(onChange).toHaveBeenLastCalledWith('04:00');

  fireEvent.change(screen.getByLabelText('Hora: minutos'), { target: { value: '30' } });
  expect(onChange).toHaveBeenLastCalledWith('10:30');

  fireEvent.click(screen.getByRole('button', { name: /PM · Tarde/ }));
  expect(onChange).toHaveBeenLastCalledWith('22:00');
});

test('shows an afternoon time correctly and converts 12 AM / 12 PM', () => {
  const onChange = jest.fn();
  const { rerender } = render(<TimePicker value="16:15" onChange={onChange} />);
  expect(screen.getByLabelText('Hora: hora')).toHaveValue('4');
  expect(screen.getByLabelText('Hora: minutos')).toHaveValue('15');
  expect(screen.getByRole('button', { name: /PM · Tarde/ })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.change(screen.getByLabelText('Hora: hora'), { target: { value: '12' } });
  expect(onChange).toHaveBeenLastCalledWith('12:15');
  rerender(<TimePicker value="09:00" onChange={onChange} />);
  fireEvent.change(screen.getByLabelText('Hora: hora'), { target: { value: '12' } });
  expect(onChange).toHaveBeenLastCalledWith('00:00');
});
