# Privacy labels

A privacy label is a short declaration, kept next to the registry, of what a component's code does with data. It is read by `building-blocks registry`, the MCP tools, and `llms.txt`, so a person or an agent can see it before copying the component in. It helps you be accurate about your app; it is not a compliance claim and it does not make an app compliant with any law or store policy.

Components whose code handles data carry a label. **No label means not declared**: a scan found no sensitive import in it. That is not a statement that the component touches no data (see "Honest limits").

## Shape

```json
{ "dataTypes": ["text_input"], "purpose": "Type a value; ...", "leavesDevice": false, "retention": "none", "consentNeeded": false }
```

Exactly these five keys; any other key is a problem. `purpose`, `retention`: non-empty text. `leavesDevice`, `consentNeeded`: true or false. `dataTypes`: a non-empty list from the closed vocabulary below.

## Vocabulary (`cli/privacy.mjs`, `DATA_TYPES`)

contact_info, health_fitness, financial_info, location, sensitive_info, contacts, user_content, photos_videos, audio, search_history, identifiers, usage_data, diagnostics (inspired by the Apple and Google category names; not a one-to-one mapping), plus `credentials` (passwords, codes), `text_input` (anything typed into a box) and `other`.

## How to say it truthfully

- `leavesDevice` is about what the component's own code does. A pure input hands the value to the app and sends nothing, so it is `false`; the purpose text then says where the value goes depends on the app.
- `retention` is what the component keeps. A component that holds nothing says `none`.
- Never write a product name or a promise ("secure", "compliant", GDPR, CCPA, HIPAA) in a label; the validator rejects them.
- `purpose` and `retention` are at most 200 characters, one line, no control characters. No duplicate data types. If `leavesDevice` is true, state a retention other than "none" or set `consentNeeded` to true.
- Components that show images the app passes in (Avatar, ImageViewer, Mosaic, ImageTile, FeedCard, UploadStatus, BatchReview) carry `photos_videos` and say they do not fetch or store them.

## Adding or changing a label

1. Edit `cli/privacy-labels.json`, keyed by the exported component name.
2. Run `node scripts/gen-llms.mjs` so `llms.txt` shows `privacy: <types>` for it.
3. Run `npm test`.

## What the gate checks (`tests/cli/privacy.test.ts`)

- Every label passes `validatePrivacy`, through `checkManifest` and, before anything is rendered, `buildManifest`. A corrupt or missing labels file, or an invalid label, makes `buildManifest` throw, so `registry`, `llms.txt` generation and the MCP server fail instead of printing less. A label keyed to a name that is not a component (a misspelling, a hook) is a `checkManifest` problem, which the test run enforces.
- A scan finds each component that, in its own source or in a component it renders, uses a sensitive import (`expo-camera`, `expo-location`, `expo-image-picker`, `expo-contacts`, `expo-media-library`, `expo-file-system`, async storage, `expo-secure-store`, `TextInput`, `Linking`, the PIN sanitiser, `Image`, `ImageTile`, a `media` prop, the upload job type). Each one must have a label or an entry in `tests/fixtures/privacy-allowlist.json` with a reason. A stale allow-list entry fails. A label on a component the scan does not flag fails.
- `llms.txt` and the MCP output show the same labels as the manifest.

## Honest limits

A label is a declaration, not proof. The scan's blind spots: display of data the caller passes in, `Linking`, `Image`, `Clipboard`, and platform modules (storage, secure session, file folder, save to phone, push), which are not components and cannot carry a label. The gate compares what is declared with a fixed list of imports; it cannot see everything a product does with the values it receives, and it does not read product code. The one allow-listed component is `KeyboardAvoidingForm`: it only asks `TextInput` which field has focus so it can scroll, and never reads what was typed.
