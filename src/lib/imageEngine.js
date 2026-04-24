const sharp = require('sharp');

const { parseColor, toSharpColor } = require('./color');
const {
  getMimeTypeForFormat,
  normalizeFormat,
  renderBufferWithFormat,
} = require('./format');

async function createStateFromInputBuffer(buffer, output = {}) {
  const metadata = await sharp(buffer).metadata();
  const canonicalBuffer = await sharp(buffer).ensureAlpha().png().toBuffer();
  const canonicalMetadata = await sharp(canonicalBuffer).metadata();
  const sourceFormat = normalizeFormat(metadata.format, 'png');

  return {
    buffer: canonicalBuffer,
    metadata: canonicalMetadata,
    output: {
      format: output.format ? normalizeFormat(output.format, sourceFormat) : sourceFormat,
      quality: output.quality,
      backgroundColor: output.backgroundColor || '#ffffff',
    },
    sourceFormat,
  };
}

async function createBlankState(width, height, backgroundColor, output = {}) {
  const buffer = await sharp({
    create: {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
      channels: 4,
      background: toSharpColor(backgroundColor, '#00000000'),
    },
  })
    .png()
    .toBuffer();

  return createStateFromInputBuffer(buffer, {
    ...output,
    format: output.format || 'png',
  });
}

async function updateStateBuffer(state, buffer) {
  const canonicalBuffer = await sharp(buffer).ensureAlpha().png().toBuffer();
  const metadata = await sharp(canonicalBuffer).metadata();

  return {
    ...state,
    buffer: canonicalBuffer,
    metadata,
  };
}

async function finalizeState(state, outputOverrides = {}) {
  const format = normalizeFormat(outputOverrides.format || state.output.format || state.sourceFormat, 'png');
  const background = toSharpColor(outputOverrides.backgroundColor || state.output.backgroundColor || '#ffffff');
  const buffer = await renderBufferWithFormat(state.buffer, {
    background,
    format,
    quality: outputOverrides.quality ?? state.output.quality,
  });

  return {
    buffer,
    fileExtension: format,
    format,
    mimeType: getMimeTypeForFormat(format),
  };
}

async function getImageInformation(buffer) {
  const image = sharp(buffer);
  const metadata = await image.metadata();
  const stats = await image.stats();

  return {
    channels: metadata.channels,
    density: metadata.density,
    format: metadata.format,
    hasAlpha: Boolean(metadata.hasAlpha),
    height: metadata.height,
    orientation: metadata.orientation,
    size: metadata.size,
    space: metadata.space,
    width: metadata.width,
    dominantColor: stats.dominant,
  };
}

function parseOutputSettings(options = {}) {
  return {
    backgroundColor: options.outputBackgroundColor || '#ffffff',
    format: options.outputFormat && options.outputFormat !== 'inherit' ? options.outputFormat : undefined,
    quality: options.quality ?? undefined,
  };
}

module.exports = {
  createBlankState,
  createStateFromInputBuffer,
  finalizeState,
  getImageInformation,
  parseColor,
  parseOutputSettings,
  updateStateBuffer,
};
