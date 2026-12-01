# Dependencies

One line per dependency, written as the name, a vertical bar, then why it is here. A test in Building Blocks keeps this in step with `package.json` for a new app; when you add a dependency, add its line here in the same change.

## Runtime

@expo/metro-runtime | Lets Expo's web export run the app in a browser.
@holroyd/building-blocks | The shared tokens, theme and accessible components this app is built from.
expo | The app framework: dev server, build and Expo Go support.
expo-font | Loads the bundled fonts the components use.
expo-symbols | Icons for the component set.
react | The UI library.
react-dom | Renders React in the browser for the web export.
react-native | The native UI layer for iPhone and Android.
react-native-safe-area-context | Keeps screens out from under notches and system bars.
react-native-web | Runs React Native components in the browser for the web export.

## Development and tests

@eslint/js | Base lint rules.
@react-native-async-storage/async-storage | Storage the component library needs when running tests.
@testing-library/react-native | Renders components in tests and finds them by what a user sees.
@types/jest | Type definitions for the test functions.
@types/node | Type definitions for Node scripts and config.
@types/react | Type definitions for React.
eslint | Finds code problems before they ship.
eslint-plugin-react-hooks | Lint rules that catch misused React hooks.
eslint-plugin-react-native | Lint rules for React Native styles and components.
expo-crypto | Random and hashing functions the component library's platform layer uses in tests.
expo-file-system | File access the component library's platform layer uses in tests.
expo-haptics | Touch feedback the component library calls, mocked in tests.
expo-secure-store | Secure storage the component library calls, mocked in tests.
globals | Names of built-in globals so lint knows them.
jest | The test runner.
jest-expo | Jest setup that understands Expo and React Native.
prettier | Keeps code formatting consistent.
react-test-renderer | Renders React for tests, required by the testing library.
typescript | Strict type checking.
typescript-eslint | Lint rules that understand TypeScript.
