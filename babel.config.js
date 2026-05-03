module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // babel-preset-expo already adds react-native-worklets/plugin when worklets is
    // installed (Reanimated 4). Do not add react-native-reanimated/plugin again here.
  };
};
