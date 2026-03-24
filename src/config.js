const path = require('path');
const fs   = require('fs');
const { app } = require('electron');

function resolveBaseDir() {
  if (!app.isPackaged) return path.join(__dirname, '..');
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) return portableDir;
  return process.resourcesPath;
}

function resolveConfigPath() {
  if (!app.isPackaged) {
    return path.join(__dirname, '..', 'config.js');
  }
  // 便携版：优先读取 .scr 同目录下的 config.js，方便用户修改
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (portableDir) {
    const beside = path.join(portableDir, 'config.js');
    if (fs.existsSync(beside)) return beside;
  }
  // 回退到打包内置的 config.js
  return path.join(process.resourcesPath, 'config.js');
}

function getCacheDir() {
  return path.join(resolveBaseDir(), 'covers');
}

const config = require(resolveConfigPath());
module.exports = { ...config, getCacheDir };
