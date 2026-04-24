const { parseColor, toSvgColor } = require('./color');
const { getFontRegistry } = require('./fontRegistry');
const { layoutTextBlock } = require('./textLayout');

let clipCounter = 0;

async function renderTextOverlay(options) {
  const registry = await getFontRegistry();
  const box = normalizeBox(options);
  const layout = layoutTextBlock(registry, {
    ...options,
    ...box,
  });
  const clipId = `vmtech-text-clip-${clipCounter += 1}`;
  const svg = buildTextSvg(layout, {
    ...options,
    ...box,
    clipId,
  });

  return {
    layout,
    resolvedFontFamily: layout.primaryFont.family,
    svg: Buffer.from(svg),
  };
}

function normalizeBox(options) {
  const x = Math.max(0, Number(options.x ?? options.positionX ?? 0));
  const y = Math.max(0, Number(options.y ?? options.positionY ?? 0));
  const width = Math.max(1, Number(options.width ?? ((options.canvasWidth ?? 1) - x)));
  const height = Math.max(1, Number(options.height ?? ((options.canvasHeight ?? 1) - y)));

  return {
    height,
    width,
    x,
    y,
  };
}

function buildTextSvg(layout, options) {
  const background = parseColor(options.backgroundColor ?? '#00000000');
  const textColor = toSvgColor(options.fontColor ?? options.color ?? '#000000');
  const elements = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${options.canvasWidth}" height="${options.canvasHeight}" viewBox="0 0 ${options.canvasWidth} ${options.canvasHeight}">`,
    '<defs>',
    `<clipPath id="${options.clipId}">`,
    `<rect x="${round(options.x)}" y="${round(options.y)}" width="${round(options.width)}" height="${round(options.height)}" />`,
    '</clipPath>',
    '</defs>',
    `<g clip-path="url(#${options.clipId})">`,
  ];

  if (background.a > 0) {
    elements.push(
      `<rect x="${round(options.x)}" y="${round(options.y)}" width="${round(options.width)}" height="${round(options.height)}" fill="${toSvgColor(
        background,
      )}" />`,
    );
  }

  const offsetY = calculateVerticalOffset(layout, options);
  elements.push(`<g fill="${textColor}">`);

  layout.lines.forEach((line, lineIndex) => {
    const lineX = calculateHorizontalOffset(line, options);
    const actualBaselineY = options.y + offsetY + lineIndex * layoutTextLineHeight(layout) + line.ascent;

    for (const run of line.runs) {
      const runX = options.x + lineX + run.x;
      for (const glyph of run.glyphs) {
        elements.push(
          `<path d="${glyph.path}" transform="translate(${round(runX + glyph.x)} ${round(
            actualBaselineY - glyph.y,
          )}) scale(${round(layout.fontSize / run.entry.font.unitsPerEm)} ${round(
            -(layout.fontSize / run.entry.font.unitsPerEm),
          )})" />`,
        );
      }
    }
  });

  elements.push('</g>');
  elements.push('</g>');

  if (options.showTextBoxHelper) {
    elements.push(buildTextBoxHelperRect(options));
  }

  elements.push('</svg>');

  return elements.join('');
}

function layoutTextLineHeight(layout) {
  if (layout.lineHeightPx != null) {
    return layout.lineHeightPx;
  }

  const firstLine = layout.lines[0];
  if (firstLine) {
    return firstLine.ascent + firstLine.descent;
  }

  return layout.fontSize;
}

function calculateHorizontalOffset(line, options) {
  if (options.horizontalAlign === 'center') {
    return Math.max(0, (options.width - line.width) / 2);
  }
  if (options.horizontalAlign === 'right') {
    return Math.max(0, options.width - line.width);
  }
  return 0;
}

function calculateVerticalOffset(layout, options) {
  const contentHeight = layout.totalHeight;
  if (options.verticalAlign === 'middle') {
    return Math.max(0, (options.height - contentHeight) / 2);
  }
  if (options.verticalAlign === 'bottom') {
    return Math.max(0, options.height - contentHeight);
  }
  return 0;
}

function round(value) {
  return Number.parseFloat(Number(value).toFixed(4));
}

function buildTextBoxHelperRect(options) {
  const x = round(options.x + 0.5);
  const y = round(options.y + 0.5);
  const width = round(Math.max(0, options.width - 1));
  const height = round(Math.max(0, options.height - 1));

  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="#ff0000" stroke-width="1" stroke-dasharray="4 2" stroke-linecap="square" shape-rendering="crispEdges" vector-effect="non-scaling-stroke" />`;
}

module.exports = {
  renderTextOverlay,
};
