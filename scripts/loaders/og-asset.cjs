const MIME_TYPES = {
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function mimeTypeOf(path) {
  const extension = Object.keys(MIME_TYPES).find((ext) => path.endsWith(ext));

  return extension ? MIME_TYPES[extension] : "application/octet-stream";
}

module.exports = function ogAssetLoader(source) {
  const mime = mimeTypeOf(this.resourcePath);
  const dataUrl = `data:${mime};base64,${source.toString("base64")}`;

  return `export default ${JSON.stringify(dataUrl)};`;
};

module.exports.raw = true;
