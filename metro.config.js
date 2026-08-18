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

// The Anthropic SDK reaches for Node builtins (node:fs) on its credential-file
// path — code this app never runs, because it passes an API key explicitly.
// React Native has no such builtins, so resolve them to an empty module rather
// than failing the bundle. If one of those paths ever did run it would throw
// plainly, rather than misbehaving quietly.
const baseResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith("node:")) {
    return { type: "empty" };
  }
  return (baseResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./global.css" });
