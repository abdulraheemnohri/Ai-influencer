const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('pulsecraftDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
}));
