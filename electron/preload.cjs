// Preload isolado — reservado para APIs futuras do desktop.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('nimbusDesktop', {
  isDesktop: true,
});
