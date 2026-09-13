const { withXcodeProject } = require("@expo/config-plugins");

/**
 * Turns off Xcode's user-script sandboxing.
 *
 * React Native's "Bundle React Native code and images" phase reads from
 * node_modules and writes main.jsbundle into the build directory. With
 * ENABLE_USER_SCRIPT_SANDBOXING on — which Xcode 26 defaults to — both are
 * denied, and the archive fails with:
 *
 *   Error: EPERM: operation not permitted, open '.../main.jsbundle'
 *   Sandbox: find(…) deny(1) file-read-data .../ios/Pods
 *
 * This lives as a plugin rather than a setting changed in Xcode because ios/
 * is generated: prebuild would overwrite it on the next run.
 */
module.exports = function withoutUserScriptSandbox(config) {
  return withXcodeProject(config, (cfg) => {
    const sections = cfg.modResults.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(sections)) {
      const settings = sections[key].buildSettings;
      if (settings) settings.ENABLE_USER_SCRIPT_SANDBOXING = "NO";
    }
    return cfg;
  });
};
