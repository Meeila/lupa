const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

config.resolver.sourceExts.push("sql");
config.resolver.assetExts.push("wasm");

// expo-sqlite WASM on web needs SharedArrayBuffer, which browsers gate behind
// these cross-origin isolation headers.
config.server = config.server ?? {};
const baseEnhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const wrapped = baseEnhance ? baseEnhance(middleware, server) : middleware;
  return (req, res, next) => {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
    return wrapped(req, res, next);
  };
};

module.exports = withNativeWind(config, { input: "./global.css" });
