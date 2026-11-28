import { Button, Screen, Txt } from '@holroyd/building-blocks/native';

/** The first screen. Easy view comes from the ThemeProvider around it; the button asks the root to switch it. */
export default function App({
  easyView = false,
  onToggleEasyView = () => {},
}: {
  easyView?: boolean;
  onToggleEasyView?: () => void;
}) {
  return (
    <Screen>
      <Txt variant="title1" role="header">
        {{name}}
      </Txt>
      <Txt>Your app is running. Easy view makes the words bigger for everyone.</Txt>
      <Button
        label={easyView ? 'Turn Easy view off' : 'Turn Easy view on'}
        onPress={onToggleEasyView}
      />
    </Screen>
  );
}
