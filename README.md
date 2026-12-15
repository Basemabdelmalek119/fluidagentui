# Fluid Agent UI Community

Let a user change their mind before your app or agent takes action. Define the steps once, render them with your own components and keep the final operation in your backend.

Suppose someone enters a friend's name for library pickup, then decides to collect the books themselves. The runtime drops the hidden name from the review and the submitted payload. An explicit acknowledgement can be required before the host receives a request.

This release candidate is an ESM JavaScript runtime with zero runtime dependencies. It runs locally with no account, telemetry or model call. You supply the service definition, API contract, components and authorized handler. The React app in the repository is an example.

## First run from source

Run `npm run demo:ios` with Node 24 and Expo Go for SDK 57 on a booted iOS simulator. For a web preview use `npm ci --ignore-scripts` followed by `npm run dev`. See [your first integration](docs/adoption.md) in the source checkout. The npm archive contains the runtime. The source checkout includes the example apps.

## Mobile apps

Use `@fluidagentui/sdk/mobile` for an in-memory task session in a React Native app. The [mobile guide](docs/mobile.md) covers installation, native controls, backgrounding, review and the Expo example.

## Try it in an existing app

For the local candidate, install the reviewed archive from your project directory.

```sh
npm install ./fluidagentui-sdk-1.0.0-rc.4.tgz
```

Once the release candidate is published, the equivalent registry command is `npm install @fluidagentui/sdk@1.0.0-rc.4`.

Save the following as `pickup.mjs` and run `node pickup.mjs` in a modern Node environment. This example stops at review until your application calls the exported confirmation handler.

```js
import { createJourney, createContractMock } from '@fluidagentui/sdk'

const endpoint = { method: 'post', path: '/pickups' }
const service = {
  title: 'Library pickup',
  reviewAcknowledgement: 'I confirm the pickup details.',
  steps: [
    { id: 'details', title: 'Pickup', source: 'P1', pattern: 'form',
      fields: [{ id: 'name', label: 'Collector', kind: 'text', required: true }] },
    { id: 'check', title: 'Check pickup', source: 'P2', pattern: 'review', endpoint },
    { id: 'done', title: 'Confirmed', source: 'P3', pattern: 'confirmation' }
  ]
}
const schema = key => ({
  type: 'object', required: [key], additionalProperties: false,
  properties: { [key]: { type: 'string', minLength: 1 } }
})
const contract = { paths: { '/pickups': { post: {
  requestBody: { content: { 'application/json': { schema: schema('name') } } },
  responses: { 201: { content: { 'application/json': {
    schema: schema('reference'), example: { reference: 'LIB-DEMO-007' }
  } } } }
} } } }

const flow = createJourney(service, contract, createContractMock(contract))
await flow.advance({ name: 'Alex' })
console.log(flow.step.title, flow.review)

export async function confirmPickup(checked) {
  await flow.advance({ reviewAcknowledged: checked })
  return flow.receipt.reference
}
```

Your UI should show **Check pickup** with **Collector · Alex**. Call `confirmPickup(true)` only after the user checks the acknowledgement and presses confirm. The local mock returns `LIB-DEMO-007`. A real application must use a server that verifies the user, review, permissions and submitted values.

## Run the React example

From the GitHub checkout with Node 24 and npm, run

```sh
npm ci --ignore-scripts
npm test
npm run dev
```

Open http://127.0.0.1:4876. Select **Someone else**, enter **Alex**, then review. Go back and select **I will**. Verify the name disappears. Confirm the pickup to receive a fictional reference.

## What you control

- Your app supplies all labels, inputs, layout, navigation and accessibility behavior.
- Your trusted backend controls permissions, idempotency, review expiry and final execution.
- An agent can suggest a task. Keep the service definitions and operations allowlisted in the host. Never execute arbitrary model output.
- The runtime manages in-memory state while the journey object exists. Reloading the page clears it unless you separately implement persistence.

See the repository for the [integration guide](docs/integration.md), [React example](example) and [contribution guide](CONTRIBUTING.md).

Licensed under Apache-2.0. See LICENSE and NOTICE.md.
