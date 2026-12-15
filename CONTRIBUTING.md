# Contributing to Fluid Agent UI Community

Start a discussion for API proposals, open an issue for reproducible behavior or send a small pull request for an agreed fix.

Useful first contributions include keyboard behavior, accessible field feedback, internationalized labels, sample adapters, example services, validation tests and documentation. Use original or authorized synthetic fixtures. Do not attach customer requirements, identity documents, tokens, provider logs or proprietary design exports.

1. Use Node 24 and run npm ci --ignore-scripts.
2. Start with npm test and npm run dev. Reproduce the issue with the smallest fixture.
3. Add a failing regression test, then fix the defect. Preserve typed values, conditional field cleanup and explicit approval. Keep host authorization outside the client.
4. Run npm test, npm run build and npm pack --dry-run. For visual changes, include mobile and desktop evidence and keyboard steps.
5. Describe limitations and compatibility. Request maintainer review before changing a public contract or adding a dependency.

Report security concerns privately using the instructions in SECURITY.md. Never put sensitive reports in a public issue.
