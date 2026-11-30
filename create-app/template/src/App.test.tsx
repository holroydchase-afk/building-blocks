import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '@holroyd/building-blocks/native';
import App from './App';

describe('first screen', () => {
  it('shows the name and a labelled Easy view button that responds to a tap', () => {
    const onToggle = jest.fn();
    render(
      <ThemeProvider>
        <App onToggleEasyView={onToggle} />
      </ThemeProvider>,
    );
    expect(screen.getByText('{{name}}')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Turn Easy view on' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
