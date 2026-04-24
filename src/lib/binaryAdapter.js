const { getMimeTypeForFormat, updateFileNameExtension } = require('./format');

function cloneValue(value) {
  return value ? JSON.parse(JSON.stringify(value)) : value;
}

async function readInputBinary(context, item, itemIndex, propertyName) {
  context.helpers.assertBinaryData(itemIndex, propertyName);

  const buffer = await context.helpers.getBinaryDataBuffer(itemIndex, propertyName);
  const binary = cloneValue(item.binary?.[propertyName] ?? {});

  return {
    buffer,
    binary,
  };
}

function createPairedItem(itemIndex) {
  return {
    item: itemIndex,
  };
}

async function writeOutputBinary(context, item, itemIndex, propertyName, rendered, options = {}) {
  const outputBinary = cloneValue(item.binary ?? {}) ?? {};
  const existing = cloneValue(outputBinary[propertyName] ?? {}) ?? {};
  const fileName = updateFileNameExtension(
    options.fileName || existing.fileName || rendered.fileName || 'vmtech-edit-image',
    rendered.fileExtension || rendered.format || 'png',
    'vmtech-edit-image',
  );
  const mimeType = rendered.mimeType || getMimeTypeForFormat(rendered.format || rendered.fileExtension || 'png');
  const prepared = await context.helpers.prepareBinaryData(rendered.buffer, fileName, mimeType);

  outputBinary[propertyName] = {
    ...existing,
    ...prepared,
    fileName,
    fileExtension: rendered.fileExtension || rendered.format || 'png',
    mimeType,
  };

  return {
    json: cloneValue(item.json) ?? {},
    binary: outputBinary,
    pairedItem: createPairedItem(itemIndex),
  };
}

function buildInformationItem(item, itemIndex, information, propertyName) {
  return {
    json: information,
    binary: cloneValue(item.binary ?? {}),
    pairedItem: createPairedItem(itemIndex),
  };
}

module.exports = {
  buildInformationItem,
  readInputBinary,
  writeOutputBinary,
};
