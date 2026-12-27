// Public configuration for the isolated PR preview only. Production remains disabled.
const previewOrigin = 'https://rummbo--pr-68-review-v2-4ujn0p67.web.app';
window.RUMBO_PUSH_CONFIG = Object.freeze(location.origin === previewOrigin ? {
  endpoint: 'https://rumbo-push-preview.rummbo-app.workers.dev',
  publicKey: 'BAUesVqSBaOD8jOxLFwWC0F381t7QYDdXmY6WGN5OAzkwv1I2HQLY71rZM7DfGl3rMpxns0hr-rsL2WIW1sg5FA'
} : { endpoint: null, publicKey: null });
