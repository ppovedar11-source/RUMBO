// Public configuration for the isolated PR preview only. Production remains disabled.
const previewOrigin = 'https://rummbo--pr-68-review-v2-4ujn0p67.web.app';
window.RUMBO_PUSH_CONFIG = Object.freeze(location.origin === previewOrigin ? {
  endpoint: 'https://rumbo-push-preview.rummbo-app.workers.dev',
  publicKey: 'BCZyvwBvGCPbB-7ZaiZWUKvEIK-JGbiM5ydHxbcToLthqXGIRUsd2uMS0u9978j6cm0Ydu7qhpzAP4RHNoHjpZY'
} : { endpoint: null, publicKey: null });
