const { withInfoPlist } = require("@expo/config-plugins");

/**
 * Drops NSMicrophoneUsageDescription from the Info.plist.
 *
 * expo-camera's own config plugin always writes the key — its
 * `microphonePermission: false` only declines to override the default English
 * string, it does not remove the entry. Lupa photographs labels and never
 * records, so shipping the key would declare a permission the app cannot
 * justify (and ask for it in English on a Polish phone).
 *
 * This runs after expo-camera's plugin, so it removes what that one added.
 */
module.exports = function withoutMicrophone(config) {
  return withInfoPlist(config, (cfg) => {
    delete cfg.modResults.NSMicrophoneUsageDescription;
    return cfg;
  });
};
