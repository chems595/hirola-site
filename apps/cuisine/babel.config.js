module.exports = function (api) {
  api.cache(true);
  // babel-preset-expo ajoute automatiquement le plugin react-native-worklets (Reanimated 4).
  return { presets: ['babel-preset-expo'] };
};
