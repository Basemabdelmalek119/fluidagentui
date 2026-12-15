# Ship a first interaction inside your app

Start with one reversible decision. A useful example is choosing who will collect an order. Let the customer change their answer before sending it. Keep your own controls, navigation and sign-in.

## Try the sample first

Use Node 24 and npm in a clean copy of the source. For the iOS example, install Expo Go for SDK 57 on an iOS simulator. The helper creates a new folder, packs the library, installs the archive and starts the local Metro server. It leaves the example folder intact after you stop the server.

```sh
npm run demo:ios
```

Open the project on the simulator. Choose **Arrange pickup**, then **Someone else**. Try continuing with the name blank. Enter a name, continue, edit and switch to **I will**. Check that the name disappears from the review. Confirm the details and look for `LIB-DEMO-007`. That reference comes from the example API contract. The sample sends no real order.

For the React web example, run `npm ci --ignore-scripts` and `npm run dev` in the source directory. Repeat the same change of collector.

## Use an existing app

1. Install the reviewed package in your app. For local use run `npm install --ignore-scripts /path/to/fluidagentui-sdk-1.0.0-rc.4.tgz`.
2. Start from [the sample service](../example/service.js). Replace the fictional data with a trusted definition and matching JSON contract. Each step has a stable ID and source. Review the operation, allowed values, dependencies and receipt mapping with the service owner. This step is assisted configuration. The library does not discover your APIs or interpret a raw document.
3. Map a known user intent or agent tool to this allowlisted definition. Let the user abandon the task. Reject an unknown intent, an unauthorized operation or unsupported input before offering confirmation.
4. Use [the mobile session](mobile.md) in a React Native route or [the controller](integration.md) in your web app. Keep one session per task. Replace sample controls with your own accessible inputs and actions. Preserve field IDs, value types, visible errors, selection and keyboard focus.
5. Supply your authenticated handler. Revalidate the operation and the current user's rights on the server. Tie approval to this exact review. Reject a stale review, unsupported field, reused token or changed account. Use a stable backend idempotency key per operation. Reconcile an unknown outcome before retrying.
6. Return the actual status and reference from your backend. A pending request stays pending. Never infer completion from the user pressing a button.

## Check the integration

- Change an answer after review. Verify hidden fields are absent in the outgoing body.
- Background the app after checking consent. On return require fresh consent.
- Test an invalid choice, revoked permission, stale price, double tap and dropped response. Confirm at most one authorized operation.
- Test compact screens with the keyboard open and larger text. Check the final action remains reachable and the first error is visible.
- Compare the components, labels and focus behavior with your design system. A component ID alone cannot verify these properties.

If your service needs several dependent operations, let the host coordinate separate sessions. The mobile entry point handles a single final write. The example does not include binary storage, location services, an agent provider or customer design assets.
