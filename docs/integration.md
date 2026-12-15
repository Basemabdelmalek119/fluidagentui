# Add a journey to an existing app

Start with [the pickup definition](../example/service.js) and [the React host](../example/App.jsx). The example mounts its own root for demonstration. In an existing app render the Pickup component in your current route and keep one journey instance per active task. Remount it on user or task changes.

## Bind a screen

1. Read `flow.step` and render the title, labels and controls from your design system. Use stable field IDs for state and unique DOM IDs for each mounted journey.
2. Pass current values to `fieldVisible(field, values)`. Avoid displaying hidden values in the review. Clear dependent drafts when a controlling answer changes.
3. Await `flow.advance(values)`. Disable controls while awaiting. For `JourneyInputError`, use `fieldId` to place feedback and focus the affected control. Keep the draft on failure.
4. Render `flow.reviewFields` as label/value pairs. Use `flow.back()` and `flow.fieldValues()` to edit. Require a new confirmation after edits.
5. Supply the acknowledgement from the real user control. Display success only after the trusted handler returns an accepted receipt. Distinguish pending states and final outcomes in the host.

## Bind an operation

`createJourney(service, contract, submit, prepareReview?)` calls the optional async preparation handler with the endpoint and proposed payload on entry to review. Return an opaque token bound by your server to the user, service revision, payload and expiry. The submit function receives the endpoint, payload and approval metadata. A reviewed request includes `confirmed`, `acknowledged` and, where supplied, `reviewToken`. The acknowledgement flag reflects the user input at submission. Do not treat preparation as consent.

Keep the mapping from your local operation ID to an authenticated backend route under host control. Validate fields and permission again there. Reject expired or changed reviews and enforce idempotency server-side. Throw from submit on rejection. A failed submit preserves the review. For a lost response, check transaction status before offering a retry. A client-side busy flag alone cannot prevent duplicate writes across sessions.

## API reference

| Export | Use |
|---|---|
| createJourney | Create the in-memory controller. Read step, review, reviewFields, fieldValues() and receipt. Call advance(input) or back(draft). |
| compileService | Check a host-defined step list and its endpoint references. Returns normalized steps or throws. |
| fieldVisible | Evaluate a supported equals, in or contains condition against the supplied values. |
| JourneyInputError | Validation error with a fieldId and message. |
| createContractMock | Return an async submit handler. It checks a JSON request and uses a successful response example from the contract. |
| validateContractRequest | Check a payload against a supported request schema. Throws on invalid data. |
| createRegistryVerifier | Create an identity check for trusted markup emitted by your own adapter. Pass pairs of allowed node and release keys. |
| renderVerifiedComponent | Invoke a registered renderer and check that its string output passes the identity check. |

## Limits

Use trusted, reviewed definitions and adapters. The schema checker supports a bounded JSON subset. Treat unsupported schemas as an integration task. The registry checker inspects markup conventions and cannot sanitize arbitrary HTML or prove accessibility. Keep untrusted text in escaped text nodes. The example covers single selection and conditional text. It does not implement file transfer, identity, billing, automatic document ingestion or persistent storage. Use fictional data in examples and issue reports.
