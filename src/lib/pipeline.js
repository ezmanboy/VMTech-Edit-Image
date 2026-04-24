const sharp = require('sharp');

const { parseColor, toSharpColor, colorDistance } = require('./color');
const { normalizeFormat } = require('./format');
const {
  createBlankState,
  createStateFromInputBuffer,
  finalizeState,
  parseOutputSettings,
  updateStateBuffer,
} = require('./imageEngine');
const { renderTextOverlay } = require('./textRenderer');

const COMPOSITE_BLEND_MAP = {
  Add: 'add',
  Atop: 'atop',
  Bumpmap: 'overlay',
  Copy: 'source',
  CopyBlack: 'dest-in',
  CopyBlue: 'screen',
  CopyCyan: 'screen',
  CopyGreen: 'screen',
  CopyMagenta: 'overlay',
  CopyOpacity: 'dest-in',
  CopyRed: 'screen',
  CopyYellow: 'screen',
  Difference: 'difference',
  Divide: 'colour-dodge',
  In: 'in',
  Minus: 'difference',
  Multiply: 'multiply',
  Out: 'out',
  Over: 'over',
  Plus: 'add',
  Subtract: 'exclusion',
  Xor: 'xor',
};

async function runOperationPipeline({
  baseBuffer,
  operations,
  outputOptions = {},
  resolveBinaryBuffer,
}) {
  const parsedOutput = parseOutputSettings(outputOptions);
  let state = baseBuffer ? await createStateFromInputBuffer(baseBuffer, parsedOutput) : null;

  for (const operation of operations) {
    state = await applyOperation(state, operation, resolveBinaryBuffer, parsedOutput);
  }

  if (!state) {
    throw new Error('No image state was produced. Provide an input image or start the pipeline with Create.');
  }

  return finalizeState(state, parsedOutput);
}

async function applyOperation(state, operation, resolveBinaryBuffer, outputOptions) {
  switch (operation.operation) {
    case 'blur':
      return applyBlur(state, operation);
    case 'border':
      return applyBorder(state, operation);
    case 'composite':
      return applyComposite(state, operation, resolveBinaryBuffer);
    case 'create':
      return applyCreate(operation, outputOptions);
    case 'crop':
      return applyCrop(state, operation);
    case 'draw':
      return applyDraw(state, operation);
    case 'flip':
      return applySimpleTransform(state, (image) => image.flip());
    case 'flop':
      return applySimpleTransform(state, (image) => image.flop());
    case 'format':
      return applyFormat(state, operation);
    case 'opacity':
      return applyOpacity(state, operation);
    case 'pad':
      return applyPad(state, operation);
    case 'resize':
      return applyResize(state, operation);
    case 'rotate':
      return applyRotate(state, operation);
    case 'sharpen':
      return applySharpen(state, operation);
    case 'shear':
      return applyShear(state, operation);
    case 'text':
      return applyText(state, operation);
    case 'transparent':
      return applyTransparent(state, operation);
    default:
      throw new Error(`Unsupported image operation "${operation.operation}"`);
  }
}

function assertState(state, operationName) {
  if (!state) {
    throw new Error(`Operation "${operationName}" requires an input image or an earlier Create step.`);
  }
}

async function applyCreate(operation, outputOptions) {
  return createBlankState(operation.width, operation.height, operation.backgroundColor, outputOptions);
}

async function applyBlur(state, operation) {
  assertState(state, 'blur');
  const sigma = Number(operation.sigma || operation.blur || 1);
  const buffer = await sharp(state.buffer)
    .blur(Math.max(0.3, sigma))
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applySharpen(state, operation) {
  assertState(state, 'sharpen');
  const sigma = Number(operation.sigma || 1);
  const buffer = await sharp(state.buffer)
    .sharpen(Math.max(0.01, sigma))
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyBorder(state, operation) {
  assertState(state, 'border');
  const background = toSharpColor(operation.borderColor, '#000000');
  const buffer = await sharp(state.buffer)
    .extend({
      bottom: Math.max(0, Math.round(operation.borderHeight || 0)),
      left: Math.max(0, Math.round(operation.borderWidth || 0)),
      right: Math.max(0, Math.round(operation.borderWidth || 0)),
      top: Math.max(0, Math.round(operation.borderHeight || 0)),
      background,
    })
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyPad(state, operation) {
  assertState(state, 'pad');
  const background = toSharpColor(operation.backgroundColor, '#00000000');
  const buffer = await sharp(state.buffer)
    .extend({
      bottom: Math.max(0, Math.round(operation.padBottom || 0)),
      left: Math.max(0, Math.round(operation.padLeft || 0)),
      right: Math.max(0, Math.round(operation.padRight || 0)),
      top: Math.max(0, Math.round(operation.padTop || 0)),
      background,
    })
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyComposite(state, operation, resolveBinaryBuffer) {
  assertState(state, 'composite');

  if (typeof resolveBinaryBuffer !== 'function') {
    throw new Error('Composite operation requires a binary resolver.');
  }

  const overlayBuffer = await resolveBinaryBuffer(operation.dataPropertyNameComposite);
  const blend = COMPOSITE_BLEND_MAP[operation.operator] || 'over';
  const buffer = await sharp(state.buffer)
    .composite([
      {
        input: overlayBuffer,
        blend,
        left: Math.round(operation.positionX || 0),
        top: Math.round(operation.positionY || 0),
      },
    ])
    .png()
    .toBuffer();

  return updateStateBuffer(state, buffer);
}

async function applyCrop(state, operation) {
  assertState(state, 'crop');

  const left = clamp(Math.round(operation.positionX || 0), 0, Math.max(0, state.metadata.width - 1));
  const top = clamp(Math.round(operation.positionY || 0), 0, Math.max(0, state.metadata.height - 1));
  const width = Math.min(Math.max(1, Math.round(operation.width || 1)), state.metadata.width - left);
  const height = Math.min(Math.max(1, Math.round(operation.height || 1)), state.metadata.height - top);

  const buffer = await sharp(state.buffer)
    .extract({
      height,
      left,
      top,
      width,
    })
    .png()
    .toBuffer();

  return updateStateBuffer(state, buffer);
}

async function applyDraw(state, operation) {
  assertState(state, 'draw');
  const color = toSvgColor(operation.color || '#ff0000');
  const svg = createDrawSvg({
    canvasHeight: state.metadata.height,
    canvasWidth: state.metadata.width,
    color,
    cornerRadius: Number(operation.cornerRadius || 0),
    endPositionX: Number(operation.endPositionX || 0),
    endPositionY: Number(operation.endPositionY || 0),
    primitive: operation.primitive,
    startPositionX: Number(operation.startPositionX || 0),
    startPositionY: Number(operation.startPositionY || 0),
  });
  const buffer = await sharp(state.buffer)
    .composite([{ input: Buffer.from(svg) }])
    .png()
    .toBuffer();

  return updateStateBuffer(state, buffer);
}

async function applyFormat(state, operation) {
  assertState(state, 'format');
  return {
    ...state,
    output: {
      ...state.output,
      format: normalizeFormat(operation.outputFormat || operation.format, state.output.format),
      quality: operation.quality ?? state.output.quality,
    },
  };
}

async function applyOpacity(state, operation) {
  assertState(state, 'opacity');
  const opacity = clamp(Number(operation.opacity ?? 1), 0, 1);
  const { data, info } = await sharp(state.buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let index = 3; index < data.length; index += info.channels) {
    data[index] = Math.round(data[index] * opacity);
  }

  const buffer = await sharp(data, { raw: info }).png().toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyTransparent(state, operation) {
  assertState(state, 'transparent');
  const target = parseColor(operation.color || '#ffffff');
  const tolerance = Math.max(0, Math.round(operation.tolerance || 0));
  const { data, info } = await sharp(state.buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  for (let index = 0; index < data.length; index += info.channels) {
    const current = {
      r: data[index],
      g: data[index + 1],
      b: data[index + 2],
      a: data[index + 3],
    };

    if (colorDistance(current, target) <= tolerance * 4) {
      data[index + 3] = 0;
    }
  }

  const buffer = await sharp(data, { raw: info }).png().toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyResize(state, operation) {
  assertState(state, 'resize');

  const resizeOption = operation.resizeOption || 'maximumArea';
  const requestedWidth = Math.max(1, Math.round(operation.width || state.metadata.width));
  const requestedHeight = Math.max(1, Math.round(operation.height || state.metadata.height));
  let width = requestedWidth;
  let height = requestedHeight;
  let options;

  switch (resizeOption) {
    case 'ignoreAspectRatio':
      options = { fit: 'fill' };
      break;
    case 'minimumArea':
      options = { fit: 'cover' };
      break;
    case 'onlyIfLarger':
      options = { fit: 'outside', withoutReduction: true };
      break;
    case 'onlyIfSmaller':
      options = { fit: 'inside', withoutEnlargement: true };
      break;
    case 'percent':
      width = Math.max(1, Math.round(state.metadata.width * (requestedWidth / 100)));
      height = Math.max(1, Math.round(state.metadata.height * (requestedHeight / 100)));
      options = { fit: 'fill' };
      break;
    case 'maximumArea':
    default:
      options = { fit: 'inside' };
      break;
  }

  const buffer = await sharp(state.buffer)
    .resize({
      ...options,
      height,
      width,
    })
    .png()
    .toBuffer();

  return updateStateBuffer(state, buffer);
}

async function applyRotate(state, operation) {
  assertState(state, 'rotate');
  const background = toSharpColor(operation.backgroundColor || '#ffffffff', '#ffffffff');
  const buffer = await sharp(state.buffer)
    .rotate(Number(operation.rotate || 0), {
      background,
    })
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyShear(state, operation) {
  assertState(state, 'shear');
  const degreesX = Number(operation.degreesX || 0);
  const degreesY = Number(operation.degreesY || 0);
  const background = toSharpColor(operation.backgroundColor || '#00000000', '#00000000');
  const matrix = [
    [1, Math.tan((degreesX * Math.PI) / 180)],
    [Math.tan((degreesY * Math.PI) / 180), 1],
  ];
  const buffer = await sharp(state.buffer)
    .affine(matrix, {
      background,
      interpolate: 'bilinear',
    })
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applyText(state, operation) {
  assertState(state, 'text');
  const overlay = await renderTextOverlay({
    autoWrap: operation.autoWrap,
    backgroundColor: operation.backgroundColor,
    canvasHeight: state.metadata.height,
    canvasWidth: state.metadata.width,
    color: operation.fontColor,
    fontColor: operation.fontColor,
    fontFamily: operation.fontFamily,
    fontSize: Number(operation.fontSize || 18),
    fontStyle: operation.fontStyle,
    fontWeight: operation.fontWeight,
    height: Number(operation.height || Math.max(1, state.metadata.height - Number(operation.positionY || 0))),
    horizontalAlign: operation.horizontalAlign,
    lineHeight: Number(operation.lineHeight || 1.2),
    overflow: operation.overflow,
    showTextBoxHelper: operation.showTextBoxHelper,
    text: operation.text,
    verticalAlign: operation.verticalAlign,
    width: Number(operation.width || Math.max(1, state.metadata.width - Number(operation.positionX || 0))),
    x: Number(operation.positionX || 0),
    y: Number(operation.positionY || 0),
  });
  const buffer = await sharp(state.buffer)
    .composite([{ input: overlay.svg }])
    .png()
    .toBuffer();
  return updateStateBuffer(state, buffer);
}

async function applySimpleTransform(state, transformer) {
  assertState(state, 'transform');
  const buffer = await transformer(sharp(state.buffer)).png().toBuffer();
  return updateStateBuffer(state, buffer);
}

function createDrawSvg(options) {
  const elements = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${options.canvasWidth}" height="${options.canvasHeight}" viewBox="0 0 ${options.canvasWidth} ${options.canvasHeight}">`,
  ];

  if (options.primitive === 'line') {
    elements.push(
      `<line x1="${options.startPositionX}" y1="${options.startPositionY}" x2="${options.endPositionX}" y2="${options.endPositionY}" stroke="${options.color}" stroke-width="1" />`,
    );
  } else if (options.primitive === 'circle') {
    const radius = Math.hypot(
      options.endPositionX - options.startPositionX,
      options.endPositionY - options.startPositionY,
    );
    elements.push(
      `<circle cx="${options.startPositionX}" cy="${options.startPositionY}" r="${radius}" fill="${options.color}" />`,
    );
  } else {
    const left = Math.min(options.startPositionX, options.endPositionX);
    const top = Math.min(options.startPositionY, options.endPositionY);
    const width = Math.abs(options.endPositionX - options.startPositionX);
    const height = Math.abs(options.endPositionY - options.startPositionY);
    elements.push(
      `<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="${options.cornerRadius}" ry="${options.cornerRadius}" fill="${options.color}" />`,
    );
  }

  elements.push('</svg>');
  return elements.join('');
}

function toSvgColor(color) {
  const parsed = parseColor(color || '#000000');
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${parsed.alpha})`;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

module.exports = {
  COMPOSITE_BLEND_MAP,
  runOperationPipeline,
};
