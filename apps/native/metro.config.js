// Metro, the phone app's bundler. The app keeps its own install (it uses a newer React than the web app), and reads
// Moonshot's shared rules and the design system's phone tokens straight from packages/, as the web app does.
require('./loadEnv');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const root = path.resolve(__dirname, '../..');
const config = getDefaultConfig(__dirname);

config.watchFolders = [path.join(root, 'packages/core'), path.join(root, 'packages/design-system/src')];
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@moonshot/design-system/native') {
    return { type: 'sourceFile', filePath: path.join(root, 'packages/design-system/src/native/index.ts') };
  }
  if (moduleName.startsWith('@moonshot/core/')) {
    return context.resolveRequest(context, path.join(root, 'packages/core/src', moduleName.slice('@moonshot/core/'.length)), platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
