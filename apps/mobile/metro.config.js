// Expo détecte automatiquement le monorepo (watchFolders / nodeModulesPaths).
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
