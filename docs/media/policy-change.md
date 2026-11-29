# policy-change

## What it is for
How a rule in `MEDIA_POLICY` changes. The policy decides what private data leaves a device, so a change is never a one-line edit.

## Usage
A change to a field rule, the compression settings or the supported formats is one change that contains, in this order:
1. The owner's word (Chase) that the change is wanted, with the reason.
2. A privacy review of the change: what now leaves the device, and who could see it.
3. A new failing test first, then the edit. The tests for clean, cleanVideo and policy pin the defaults, so the old ones change on purpose.
4. A `version` bump in `policy.ts`.
5. This docs page and policy.md updated, and the privacy section of any app that uses the layer.

```ts
// policy.ts: a change is visible as a version bump and a pinned test
export const MEDIA_POLICY: MediaPolicy = Object.freeze({ version: 2 /* was 1 */, /* ... */ });
```

## Do and don't
- Do keep the policy a code-level frozen object, shipped with the build.
- Do add a test for every group a rule touches (image and video).
- Don't add a remote, environment, storage or user setting for any rule.
- Don't change a default to suit one app: that app passes its own frozen object at build time and takes the review itself.
