// Public configuration for the isolated PR preview only. Production remains disabled.
const previewOrigin = 'https://rummbo--pr-68-review-v2-4ujn0p67.web.app';
window.RUMBO_PUSH_CONFIG = Object.freeze(location.origin === previewOrigin ? {
  endpoint: 'https://rumbo-push-preview.rummbo-app.workers.dev',
  publicKey: 'BF3TNmJx8h5TKaapLDUr_KfO6f3VG5SMWdj_JLEzeAtBRUCfx0MCPMDMqEiBV2R3pmV_TV07jl_0AJAixycdWGs'
} : { endpoint: null, publicKey: null });
