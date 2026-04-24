const { hasGlyph } = require('./fontRegistry');

const ELLIPSIS = '…';
const MIN_FONT_SIZE = 6;

function layoutTextBlock(registry, options) {
  const normalized = normalizeOptions(options);

  if (normalized.overflow === 'shrink-to-fit') {
    const fitted = layoutWithShrinkToFit(registry, normalized);
    if (fitted) {
      return fitted;
    }
  }

  return finalizeOverflow(layoutOnce(registry, normalized), registry, normalized);
}

function normalizeOptions(options) {
  const fontSize = Math.max(1, Number(options.fontSize ?? 24));
  const lineHeightValue = Number(options.lineHeight ?? 1.2);
  const lineHeightPx = lineHeightValue > 3 ? lineHeightValue : fontSize * Math.max(0.8, lineHeightValue);
  const width = Math.max(1, Number(options.width ?? options.canvasWidth ?? 1));
  const height = Math.max(1, Number(options.height ?? options.canvasHeight ?? 1));

  return {
    ...options,
    autoWrap: options.autoWrap !== false,
    fontFamily: options.fontFamily || 'auto',
    fontSize,
    fontStyle: options.fontStyle === 'italic' ? 'italic' : 'normal',
    fontWeight: Number(options.fontWeight ?? 400),
    height,
    horizontalAlign: normalizeHorizontalAlign(options.horizontalAlign),
    lineHeightPx,
    lineHeightValue,
    overflow: normalizeOverflow(options.overflow),
    text: String(options.text ?? ''),
    verticalAlign: normalizeVerticalAlign(options.verticalAlign),
    width,
  };
}

function layoutWithShrinkToFit(registry, options) {
  const initialSize = options.fontSize;
  const minimumSize = Math.min(initialSize, Number(options.minFontSize ?? MIN_FONT_SIZE));

  for (let size = initialSize; size >= minimumSize; size -= 1) {
    const candidateOptions = {
      ...options,
      fontSize: size,
      lineHeightPx:
        options.lineHeightValue > 3 ? options.lineHeightValue : size * Math.max(0.8, options.lineHeightValue),
      overflow: 'wrap',
    };
    const candidate = layoutOnce(registry, candidateOptions);
    if (fitsInside(candidate, candidateOptions)) {
      return {
        ...candidate,
        shrinkApplied: size !== initialSize,
      };
    }
  }

  return null;
}

function finalizeOverflow(layout, registry, options) {
  const maxVisibleLines = Math.max(1, Math.floor(options.height / options.lineHeightPx) || 1);
  let lines = layout.lines;
  let truncated = layout.totalHeight > options.height;

  if (layout.lines.length > maxVisibleLines) {
    lines = layout.lines.slice(0, maxVisibleLines);
    truncated = true;
  }

  if (options.overflow === 'ellipsis' && lines.length > 0) {
    const lastIndex = lines.length - 1;
    const lastLine = lines[lastIndex];
    const needsEllipsis =
      truncated ||
      (!options.autoWrap && lastLine.width > options.width) ||
      lines.some((line) => line.width > options.width + 0.01);

    if (needsEllipsis) {
      lines[lastIndex] = fitEllipsis(lastLine.text, registry, options);
      truncated = true;
    }
  }

  const totalHeight = lines.length * options.lineHeightPx;

  return {
    ...layout,
    lines,
    totalHeight,
    truncated,
  };
}

function fitEllipsis(text, registry, options) {
  const graphemes = segmentGraphemes(text.trimEnd());
  const ellipsisWidth = shapeLine(ELLIPSIS, registry, options).width;

  if (ellipsisWidth > options.width) {
    return shapeLine('', registry, options);
  }

  for (let index = graphemes.length; index >= 0; index -= 1) {
    const candidate = `${graphemes.slice(0, index).join('').trimEnd()}${ELLIPSIS}`;
    const line = shapeLine(candidate, registry, options);
    if (line.width <= options.width + 0.01) {
      return line;
    }
  }

  return shapeLine(ELLIPSIS, registry, options);
}

function layoutOnce(registry, options) {
  const primaryFont = registry.resolveFont({
    family: options.fontFamily === 'auto' ? '' : options.fontFamily,
    style: options.fontStyle,
    text: options.text,
    weight: options.fontWeight,
  });
  const lineCache = new Map();
  const shape = (text) => {
    if (!lineCache.has(text)) {
      lineCache.set(text, shapeLine(text, registry, options, primaryFont));
    }
    return lineCache.get(text);
  };

  const paragraphs = options.text.split(/\r?\n/);
  const lines = [];

  for (let index = 0; index < paragraphs.length; index += 1) {
    const paragraph = paragraphs[index];

    if (!options.autoWrap || paragraph === '') {
      lines.push(shape(paragraph));
      continue;
    }

    const wrapped = wrapParagraph(paragraph, options.width, shape);
    for (const line of wrapped) {
      lines.push(line);
    }
  }

  if (lines.length === 0) {
    lines.push(shape(''));
  }

  const usedFontFamilies = Array.from(
    new Set(
      lines.flatMap((line) => line.runs.map((run) => run.entry.family)),
    ),
  );

  return {
    fontSize: options.fontSize,
    lineHeightPx: options.lineHeightPx,
    lines,
    primaryFont,
    shrinkApplied: false,
    totalHeight: lines.length * options.lineHeightPx,
    usedFontFamilies,
  };
}

function wrapParagraph(paragraph, width, shape) {
  const tokens = paragraph.match(/\S+|\s+/g) ?? [paragraph];
  const lines = [];
  let currentText = '';

  for (const token of tokens) {
    const nextText = `${currentText}${token}`;

    if (currentText && shape(nextText).width <= width + 0.01) {
      currentText = nextText;
      continue;
    }

    if (!currentText && shape(nextText).width <= width + 0.01) {
      currentText = nextText;
      continue;
    }

    if (/^\s+$/.test(token)) {
      lines.push(shape(currentText.trimEnd()));
      currentText = '';
      continue;
    }

    if (currentText) {
      lines.push(shape(currentText.trimEnd()));
      currentText = token.trimStart();
      if (shape(currentText).width <= width + 0.01) {
        continue;
      }
    } else {
      currentText = token;
    }

    const splitLines = splitLongToken(currentText, width, shape);
    const lastLine = splitLines.pop();
    lines.push(...splitLines);
    currentText = lastLine.text;
  }

  lines.push(shape(currentText.trimEnd()));
  return lines;
}

function splitLongToken(token, width, shape) {
  const graphemes = segmentGraphemes(token);
  const lines = [];
  let current = '';

  for (const grapheme of graphemes) {
    const candidate = `${current}${grapheme}`;
    if (current && shape(candidate).width > width + 0.01) {
      lines.push(shape(current));
      current = grapheme;
      continue;
    }
    current = candidate;
  }

  if (current) {
    lines.push(shape(current));
  }

  return lines.length > 0 ? lines : [shape(token)];
}

function shapeLine(text, registry, options, primaryFont) {
  const lineText = String(text ?? '');
  const defaultEntry =
    primaryFont ??
    registry.resolveFont({
      family: options.fontFamily === 'auto' ? '' : options.fontFamily,
      style: options.fontStyle,
      text: lineText,
      weight: options.fontWeight,
    });

  const clusters = segmentGraphemes(lineText);
  const groupedRuns = [];
  let active = null;

  for (const cluster of clusters) {
    const entry = hasGlyph(defaultEntry.font, cluster)
      ? defaultEntry
      : registry.resolveFont({
          style: options.fontStyle,
          text: cluster,
          weight: options.fontWeight,
        });

    if (!active || active.entry.filePath !== entry.filePath) {
      active = {
        entry,
        text: cluster,
      };
      groupedRuns.push(active);
      continue;
    }

    active.text += cluster;
  }

  const runs = [];
  let width = 0;
  let maxAscent = Math.abs(defaultEntry.font.ascent || 0) * (options.fontSize / defaultEntry.font.unitsPerEm);
  let maxDescent =
    Math.abs(defaultEntry.font.descent || 0) * (options.fontSize / defaultEntry.font.unitsPerEm);

  for (const group of groupedRuns) {
    const scale = options.fontSize / group.entry.font.unitsPerEm;
    const glyphRun = group.entry.font.layout(group.text);
    const glyphs = [];
    let cursor = 0;
    let runWidth = 0;

    for (let index = 0; index < glyphRun.glyphs.length; index += 1) {
      const glyph = glyphRun.glyphs[index];
      const position = glyphRun.positions[index];

      glyphs.push({
        path: glyph.path.toSVG(),
        x: (cursor + position.xOffset) * scale,
        y: position.yOffset * scale,
      });

      cursor += position.xAdvance;
      runWidth += position.xAdvance * scale;
    }

    maxAscent = Math.max(maxAscent, Math.abs(group.entry.font.ascent || 0) * scale);
    maxDescent = Math.max(maxDescent, Math.abs(group.entry.font.descent || 0) * scale);
    runs.push({
      entry: group.entry,
      glyphs,
      text: group.text,
      width: runWidth,
      x: width,
    });
    width += runWidth;
  }

  return {
    ascent: maxAscent,
    descent: maxDescent,
    runs,
    text: lineText,
    width,
  };
}

function fitsInside(layout, options) {
  return (
    layout.totalHeight <= options.height + 0.01 &&
    layout.lines.every((line) => line.width <= options.width + 0.01)
  );
}

function segmentGraphemes(text) {
  if (!text) {
    return [];
  }

  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (segment) => segment.segment);
  }

  return Array.from(text);
}

function normalizeHorizontalAlign(value) {
  return ['center', 'right'].includes(value) ? value : 'left';
}

function normalizeVerticalAlign(value) {
  return ['middle', 'bottom'].includes(value) ? value : 'top';
}

function normalizeOverflow(value) {
  return ['clip', 'ellipsis', 'shrink-to-fit'].includes(value) ? value : 'wrap';
}

module.exports = {
  ELLIPSIS,
  layoutTextBlock,
  segmentGraphemes,
};
