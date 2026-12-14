module.exports = function (api) {
  api.cache(true);
  // Depuis le SDK 54, babel-preset-expo ajoute automatiquement le plugin
  // react-native-worklets (Reanimated 4) : il ne faut plus le déclarer ici.
  return {
    presets: ['babel-preset-expo'],
  };
};
