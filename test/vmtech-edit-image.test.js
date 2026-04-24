const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const sharp = require('sharp');

const { getFontRegistry } = require('../src/lib/fontRegistry');
const { resolveOutputPropertyName } = require('../src/nodes/VMTechEditImage/VMTechEditImage.node');
const { layoutTextBlock } = require('../src/lib/textLayout');
const { runOperationPipeline } = require('../src/lib/pipeline');

test('font registry indexes custom fonts and resolves fallback families', async () => {
  const registry = await getFontRegistry({ refresh: true });

  assert.ok(registry.entries.length > 0, 'expected indexed fonts');
  assert.ok(registry.listFamilies().length > 0, 'expected indexed font families');

  const requestedFamily = registry.listFamilies()[0];
  const exactMatch = registry.resolveFont({
    family: requestedFamily,
    style: 'normal',
    text: 'Hello',
    weight: 400,
  });
  const fallback = registry.resolveFont({
    family: 'Definitely Missing Family',
    style: 'normal',
    text: 'Привет Hello',
    weight: 400,
  });

  assert.equal(exactMatch.family, requestedFamily);
  assert.ok(fallback.family);
  assert.ok(fallback.filePath);
});

test('text layout supports wrap, shrink-to-fit, clip and ellipsis overflow modes', async () => {
  const registry = await getFontRegistry();
  const common = {
    autoWrap: true,
    fontFamily: 'auto',
    fontSize: 28,
    fontStyle: 'normal',
    fontWeight: 400,
    lineHeight: 1.2,
    text: 'Привет мир with a very long long token that must wrap correctly across several lines.',
    width: 180,
  };

  const wrapped = layoutTextBlock(registry, {
    ...common,
    height: 300,
    overflow: 'wrap',
  });
  const clipped = layoutTextBlock(registry, {
    ...common,
    height: 45,
    overflow: 'clip',
  });
  const ellipsized = layoutTextBlock(registry, {
    ...common,
    height: 45,
    overflow: 'ellipsis',
  });
  const shrinkToFit = layoutTextBlock(registry, {
    ...common,
    fontSize: 44,
    height: 52,
    overflow: 'shrink-to-fit',
    width: 150,
  });

  assert.ok(wrapped.lines.length > 1, 'wrap mode should produce multiple lines');
  assert.ok(wrapped.lines.every((line) => line.width <= common.width + 1));
  assert.equal(clipped.truncated, true);
  assert.equal(clipped.lines.at(-1).text.endsWith('…'), false);
  assert.equal(ellipsized.truncated, true);
  assert.equal(ellipsized.lines.at(-1).text.endsWith('…'), true);
  assert.ok(shrinkToFit.fontSize < 44, 'shrink-to-fit should reduce font size');
  assert.ok(shrinkToFit.totalHeight <= 52 + 0.01);
});

test('multi-step pipeline is deterministic across repeated runs', async () => {
  const operations = [
    {
      operation: 'create',
      backgroundColor: '#ffffffff',
      width: 280,
      height: 160,
    },
    {
      operation: 'draw',
      primitive: 'rectangle',
      color: '#1f7a57ff',
      startPositionX: 18,
      startPositionY: 18,
      endPositionX: 120,
      endPositionY: 96,
      cornerRadius: 8,
    },
    {
      operation: 'text',
      text: 'VMTech\nПривет',
      fontFamily: 'auto',
      fontSize: 34,
      fontWeight: 700,
      fontStyle: 'normal',
      fontColor: '#111111ff',
      positionX: 132,
      positionY: 20,
      width: 120,
      height: 96,
      lineHeight: 1.1,
      horizontalAlign: 'left',
      verticalAlign: 'top',
      autoWrap: true,
      overflow: 'wrap',
      backgroundColor: '#ffffff00',
    },
    {
      operation: 'pad',
      backgroundColor: '#f2f2f2ff',
      padTop: 8,
      padRight: 12,
      padBottom: 8,
      padLeft: 12,
    },
    {
      operation: 'format',
      outputFormat: 'png',
      quality: 100,
    },
  ];

  const first = await runOperationPipeline({
    baseBuffer: null,
    operations,
    outputOptions: {},
    resolveBinaryBuffer: async () => {
      throw new Error('composite should not be called');
    },
  });
  const second = await runOperationPipeline({
    baseBuffer: null,
    operations,
    outputOptions: {},
    resolveBinaryBuffer: async () => {
      throw new Error('composite should not be called');
    },
  });

  const firstHash = crypto.createHash('sha256').update(first.buffer).digest('hex');
  const secondHash = crypto.createHash('sha256').update(second.buffer).digest('hex');

  assert.equal(firstHash, secondHash);
});

test('output binary property override resolves correctly and rejects empty values', async () => {
  assert.equal(resolveOutputPropertyName('data', {}), 'data');
  assert.equal(resolveOutputPropertyName('data', { outputDataPropertyName: 'editedImage' }), 'editedImage');
  assert.equal(resolveOutputPropertyName('data', { outputDataPropertyName: '  finalImage  ' }), 'finalImage');
  assert.throws(
    () => resolveOutputPropertyName('data', { outputDataPropertyName: '   ' }),
    /Output Binary Property Name cannot be empty\./,
  );
});

test('geometry operations cover resize, crop, rotate, shear, border and pad', async () => {
  const borderResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'border', borderWidth: 2, borderHeight: 3, borderColor: '#000000ff' },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const padResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'pad', padTop: 1, padRight: 2, padBottom: 3, padLeft: 4, backgroundColor: '#00000000' },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const resizeResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'resize', width: 15, height: 10, resizeOption: 'ignoreAspectRatio' },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const cropResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'crop', width: 10, height: 8, positionX: 5, positionY: 4 },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const rotateResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'rotate', rotate: 90, backgroundColor: '#ffffffff' },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const shearResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 30, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'shear', degreesX: 20, degreesY: 0, backgroundColor: '#ffffff00' },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });

  const [borderMeta, padMeta, resizeMeta, cropMeta, rotateMeta, shearMeta] = await Promise.all([
    sharp(borderResult.buffer).metadata(),
    sharp(padResult.buffer).metadata(),
    sharp(resizeResult.buffer).metadata(),
    sharp(cropResult.buffer).metadata(),
    sharp(rotateResult.buffer).metadata(),
    sharp(shearResult.buffer).metadata(),
  ]);

  assert.deepEqual({ width: borderMeta.width, height: borderMeta.height }, { width: 34, height: 26 });
  assert.deepEqual({ width: padMeta.width, height: padMeta.height }, { width: 36, height: 24 });
  assert.deepEqual({ width: resizeMeta.width, height: resizeMeta.height }, { width: 15, height: 10 });
  assert.deepEqual({ width: cropMeta.width, height: cropMeta.height }, { width: 10, height: 8 });
  assert.deepEqual({ width: rotateMeta.width, height: rotateMeta.height }, { width: 20, height: 30 });
  assert.ok(shearMeta.width > 30 || shearMeta.height > 20);
});

test('text helper toggle draws a red dashed text box only when enabled', async () => {
  const commonOperations = [
    { operation: 'create', width: 80, height: 60, backgroundColor: '#ffffffff' },
    {
      operation: 'text',
      text: '',
      fontFamily: 'auto',
      fontSize: 24,
      fontWeight: 400,
      fontStyle: 'normal',
      fontColor: '#111111ff',
      positionX: 10,
      positionY: 10,
      width: 40,
      height: 20,
      lineHeight: 1.2,
      horizontalAlign: 'left',
      verticalAlign: 'top',
      autoWrap: true,
      overflow: 'wrap',
      backgroundColor: '#ffffff00',
    },
  ];

  const withHelper = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      commonOperations[0],
      {
        ...commonOperations[1],
        showTextBoxHelper: true,
      },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });
  const withoutHelper = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      commonOperations[0],
      {
        ...commonOperations[1],
        showTextBoxHelper: false,
      },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });

  const helperBorderPixel = await getPixel(withHelper.buffer, 12, 10);
  const plainBorderPixel = await getPixel(withoutHelper.buffer, 12, 10);
  const helperInsidePixel = await getPixel(withHelper.buffer, 12, 12);

  assert.ok(helperBorderPixel.r > 200, 'helper border should add red pixels');
  assert.ok(helperBorderPixel.g < 80 && helperBorderPixel.b < 80, 'helper border should stay red');
  assert.deepEqual(plainBorderPixel, { r: 255, g: 255, b: 255, a: 255 });
  assert.deepEqual(helperInsidePixel, { r: 255, g: 255, b: 255, a: 255 });
});

test('draw, composite, transparent, opacity and format operations affect pixels and output format', async () => {
  const overlay = await sharp({
    create: {
      width: 4,
      height: 4,
      channels: 4,
      background: { r: 0, g: 0, b: 255, alpha: 1 },
    },
  })
    .png()
    .toBuffer();

  const pngResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 20, height: 20, backgroundColor: '#ffffffff' },
      {
        operation: 'draw',
        primitive: 'rectangle',
        color: '#ff0000ff',
        startPositionX: 0,
        startPositionY: 0,
        endPositionX: 10,
        endPositionY: 10,
        cornerRadius: 0,
      },
      {
        operation: 'composite',
        dataPropertyNameComposite: 'overlay',
        operator: 'Over',
        positionX: 5,
        positionY: 5,
      },
      {
        operation: 'transparent',
        color: '#ff0000ff',
        tolerance: 0,
      },
      {
        operation: 'opacity',
        opacity: 0.5,
      },
      {
        operation: 'format',
        outputFormat: 'png',
        quality: 100,
      },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async (propertyName) => {
      assert.equal(propertyName, 'overlay');
      return overlay;
    },
  });

  const jpegResult = await runOperationPipeline({
    baseBuffer: null,
    operations: [
      { operation: 'create', width: 20, height: 20, backgroundColor: '#ffffffff' },
      { operation: 'format', outputFormat: 'jpeg', quality: 90 },
    ],
    outputOptions: {},
    resolveBinaryBuffer: async () => null,
  });

  const transparentPixel = await getPixel(pngResult.buffer, 2, 2);
  const compositePixel = await getPixel(pngResult.buffer, 6, 6);
  const jpegMeta = await sharp(jpegResult.buffer).metadata();

  assert.equal(transparentPixel.a, 0);
  assert.ok(compositePixel.b > 150, 'composite pixel should remain blue');
  assert.ok(compositePixel.a >= 120 && compositePixel.a <= 135, 'opacity should reduce alpha by half');
  assert.equal(jpegMeta.format, 'jpeg');
});

async function getPixel(buffer, x, y) {
  const { data, info } = await sharp(buffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const offset = (y * info.width + x) * info.channels;

  return {
    a: data[offset + 3],
    b: data[offset + 2],
    g: data[offset + 1],
    r: data[offset],
  };
}
