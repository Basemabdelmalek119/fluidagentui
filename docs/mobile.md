# Add a task to a React Native app

The optional mobile entry point runs the same validated journey as the web example. Your app owns the UI. This sample uses React Native controls, React's external store subscription and safe area insets. It has no WebView, embedded browser, remote generator or automatic service discovery.

## Run the sample

For a new independent app run `npm run demo:ios` from the source checkout. To install without starting Metro, use `npm run demo:ios -- --prepare-only`. The command prints the new app directory. The manual steps below produce the same example.

Use Node 24, npm and Expo Go for SDK 57. From the repository root, create an independent folder. The example deliberately consumes the packed public package.

```sh
app=$(mktemp -d)
npm pack --ignore-scripts --pack-destination "$app"
cp mobile/{package.json,package-lock.json,app.json,index.js,JourneyScreen.js,TaskFrame.js,pickup.yaml} example/service.js "$app/"
cd "$app"
npm ci --ignore-scripts
npm install --ignore-scripts ./fluidagentui-sdk-1.0.0-rc.4.tgz
NODE_OPTIONS=--dns-result-order=ipv4first npx expo start --localhost --port 4897
```

Install Expo Go on a booted iOS simulator. From another terminal in the app directory run `maestro test pickup.yaml`. The test stops Expo Go, opens the local project and waits for the foreground layout. It taps the entry once with retries disabled. To build a platform bundle, run `npx expo export --platform android` or `npx expo export --platform ios`. Test native interaction separately on each supported device. A bundle alone only verifies packaging.

### Run on Android

Start an Android emulator with Expo Go for the SDK version in the sample. Use the same running project and port as above. With one emulator connected, run these commands from a second terminal.

```sh
adb reverse tcp:4897 tcp:4897
adb shell am start -W -a android.intent.action.VIEW -d exp://127.0.0.1:4897 -p host.exp.exponent
```

Turn on the on-screen keyboard. Tap **Arrange pickup** once. Continue without an answer to check the validation message. Choose **Someone else**, enter a name and tap **Continue** with the keyboard open. The review should show the unchanged name. Check the acknowledgement, leave the app and return. The draft should remain and **Confirm** should be disabled until you acknowledge again. Edit the details, choose **I will** and verify the old name disappears. Confirm the mock request and check the receipt.

## Embed into your app

Install the archive with npm. Use the public SDK entry points from an existing React Native screen. Supply a trusted, fixed service and API contract, your server transport and optionally a handler that returns a review token. Create a session once per task, outside repeated renders.

```jsx
import {useState} from 'react'
import {createMobileSession} from '@fluidagentui/sdk/mobile'
import {JourneyScreen} from './JourneyScreen.js'

export function Task({service, contract, submit, prepareReview, close}) {
  const [session] = useState(() => createMobileSession({service, contract, submit, prepareReview}))
  return <JourneyScreen session={session} title={service.title} onExit={close} />
}
```

Copy both JourneyScreen.js and TaskFrame.js into the host or bind your own controls. The example expects a SafeAreaProvider and an inset-aware parent. Replace its demo receipt with the correct status and reference from your backend. On Android, TaskFrame checks the space the keyboard still covers after the host has resized. Avoid wrapping it in a second keyboard spacer. Only mount this example screen while its route is focused. For persistent routes, subscribe to both navigation focus and AppState, call setActive only when both are active and attach hardware back handling only on the focused route. Discard the session on account, permission, service or contract changes. Keep the session above the route to retain an unfinished draft across remounts. Do not persist secrets or reuse a review token after an identity change.

## Session behavior

- Read with `useSyncExternalStore(session.subscribe, session.getSnapshot)`. Treat the snapshot and supplied definitions as read-only. Modern JavaScript with structuredClone and Object.hasOwn is required.
- The session starts inactive. Call `setActive(true)` on foreground focus. Call `setActive(false)` on blur or background to clear approval and retain in-memory answers. Process termination clears the task. Pending requests can still finish in the background.
- Bind `fields` and `values` to controls. `change(id, value)` drops hidden answers. `back()` returns false at the first step, while inactive or submitting, and after completion.
- Show the review and any acknowledgement. Only an explicit user gesture calls `acknowledge(true)`. A separate user action calls `advance()`. Check the returned boolean and read error, busy and receipt from the snapshot. There is no automatic retry or dispatch on resume.
- Use one or more introduction or form steps, a review with one endpoint, then confirmation. The sample handles copy, text, long text, single choice, checklist and repeated rows. Long option lists have a local search and a Show more action. Pass `preparationOnly` to hide confirmation for drafts. Enforce the same restriction independently in the host. The optional `TaskFrame.js` example keeps existing host controls above the keyboard. The default binding blocks maps and files. Supply an async `pickFile(field)` returning `{name,type,size}` or null on cancellation for metadata-only mock workflows. Your host controls file access and any upload, validation and scanning. The session never sends binary data. Only enable `allowPresetChoices` when the service accepts named, fixed locations in place of an interactive map. A free pin still blocks the step. No Swift, Kotlin or Flutter binding is supplied.
- Follow [the host contract](integration.md). Validate identity, authorization, current values, expiry and idempotency on the server. Resolve ambiguous failures against operation status before allowing a retry. Issue success receipts only for confirmed outcomes. Keep credentials out of the app. Treat an agent's suggestions as untrusted.

## Release policy

Run the mobile tests against the exact package in an external app. Verify keyboard, safe areas, conditional state, consent reset, backend failures and a confirmed result on both platforms. Record the reviewed commit in the repository variable MOBILE_REVIEW_SHA only after approval. A new commit invalidates the previous sign-off. Release also requires the existing package, environment and publishing approvals.

## Short viewports and keyboards

TaskFrame keeps one scroll owner. When the measured actions leave too little height for the editor, they move to the end of the content. The screen keeps the focused field mounted and repositions it when the viewport changes. Wide, short views can show two actions side by side. The sample hides decorative branding in compact views. When binding your own inputs, TaskFrame scrolls to the focused native control on focus or viewport change. Supplying onViewportLayout delegates that responsibility to your screen. Use the native app's safe areas and avoid adding a second keyboard inset.

Test with the keyboard open. Rotate both ways while editing, check that text and focus survive, then continue and verify the review. Also try larger system text, background and resume, cancellation and re-entry.

## Correct a missing answer

The example places the validation message immediately above the field identified by the mobile session. It scrolls to that message when it appears. Errors without a matching field stay at the end of the screen. Verify both paths with a long form, a multiline answer and a keyboard open. Use the same field ID across edits so a correction preserves the other answers.
