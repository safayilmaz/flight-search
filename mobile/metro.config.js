const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// The app shares the API client with the website
config.watchFolders = [path.join(__dirname, "../web/api")];
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];

module.exports = config;
