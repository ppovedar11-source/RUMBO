// Public configuration for isolated preview and production.
const previewOrigin = 'https://rummbo--pr-68-review-v2-4ujn0p67.web.app';
const productionOrigin = 'https://rummbo.web.app';
const config = location.origin === previewOrigin ? {
  endpoint: 'https://rumbo-push-preview.rummbo-app.workers.dev',
  publicKey: 'BAUesVqSBaOD8jOxLFwWC0F381t7QYDdXmY6WGN5OAzkwv1I2HQLY71rZM7DfGl3rMpxns0hr-rsL2WIW1sg5FA'
} : location.origin === productionOrigin ? {
  endpoint: 'https://rumbo-push.rummbo-app.workers.dev',
  publicKey: 'BNxsSPpYXtV8WHQKPZhgiEEuaAdZW6ELbhlm9439hkujbX5AV-b8zrGL-QIsFIPtWiPcQY6G4Be5eqAvAjrMNaw'
} : { endpoint: null, publicKey: null };
window.RUMBO_PUSH_CONFIG = Object.freeze(config);
