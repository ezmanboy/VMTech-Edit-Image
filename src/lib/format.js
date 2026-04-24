const sharp = require('sharp');

const SUPPORTED_OUTPUT_FORMATS = ['png', 'jpeg', 'webp', 'tiff', 'gif', 'avif'];
const MIME_BY_FORMAT = {
  avif: 'image/avif',
  gif: 'image/gif',
  jpeg: 'image/jpeg',
  png: 'image/png',
  tiff: 'image/tiff',
  webp: 'image/webp',
};

function normalizeFormat(format, fallback = 'png') {
  if (!format || format === 'inherit') {
    return fallback;
  }

  const normalized = String(format).toLowerCase();
  if (normalized === 'jpg') {
    return 'jpeg';
  }
  if (normalized === 'tif') {
    return 'tiff';
  }

  return SUPPORTED_OUTPUT_FORMATS.includes(normalized) ? normalized : fallback;
}

function getMimeTypeForFormat(format) {
  return MIME_BY_FORMAT[normalizeFormat(format)];
}

function applyOutputFormat(pipeline, format, quality) {
  const normalized = normalizeFormat(format);

  switch (normalized) {
    case 'jpeg':
      return pipeline.jpeg({
        quality: quality ?? 100,
        mozjpeg: true,
      });
    case 'png':
      return pipeline.png({
        quality: quality ?? 100,
        compressionLevel: 9,
      });
    case 'webp':
      return pipeline.webp({
        quality: quality ?? 100,
      });
    case 'tiff':
      return pipeline.tiff({
        quality: quality ?? 100,
      });
    case 'gif':
      return pipeline.gif();
    case 'avif':
      return pipeline.avif({
        quality: quality ?? 60,
      });
    default:
      return pipeline.png({
        quality: quality ?? 100,
        compressionLevel: 9,
      });
  }
}

async function renderBufferWithFormat(buffer, outputSettings = {}) {
  const format = normalizeFormat(outputSettings.format, 'png');
  let pipeline = sharp(buffer);

  if (format === 'jpeg') {
    const background = outputSettings.background ?? { r: 255, g: 255, b: 255, alpha: 1 };
    pipeline = pipeline.flatten({ background });
  }

  return applyOutputFormat(pipeline, format, outputSettings.quality).toBuffer();
}

function updateFileNameExtension(fileName, format, fallbackBase = 'image') {
  const safeFormat = normalizeFormat(format, 'png');
  const baseName = fileName && fileName.includes('.') ? fileName.slice(0, fileName.lastIndexOf('.')) : fileName;
  const rootName = baseName || fallbackBase;
  return `${rootName}.${safeFormat}`;
}

module.exports = {
  SUPPORTED_OUTPUT_FORMATS,
  applyOutputFormat,
  getMimeTypeForFormat,
  normalizeFormat,
  renderBufferWithFormat,
  updateFileNameExtension,
};
