import { render, screen } from '@testing-library/react';
import App from './App';

test('renders chat app', () => {
  render(<App />);
  expect(screen.getByText(/Chat/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
});
