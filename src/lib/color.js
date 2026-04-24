const HEX_COLOR_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR_PATTERN =
  /^rgba?\(\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})(?:\s*,\s*(0|0?\.\d+|1(?:\.0+)?)\s*)?\)$/i;

function parseColor(input, fallback = '#00000000') {
  const value = String(input ?? fallback).trim();

  if (HEX_COLOR_PATTERN.test(value)) {
    return parseHexColor(value);
  }

  const rgbMatch = value.match(RGB_COLOR_PATTERN);
  if (rgbMatch) {
    const [, red, green, blue, alpha = '1'] = rgbMatch;
    return createColor(
      Number.parseInt(red, 10),
      Number.parseInt(green, 10),
      Number.parseInt(blue, 10),
      Math.round(Number.parseFloat(alpha) * 255),
    );
  }

  if (value === 'transparent') {
    return createColor(0, 0, 0, 0);
  }

  if (fallback && value !== fallback) {
    return parseColor(fallback, undefined);
  }

  throw new Error(`Unsupported color value "${value}"`);
}

function parseHexColor(value) {
  const hex = value.slice(1);

  if (hex.length === 3 || hex.length === 4) {
    const expanded = hex
      .split('')
      .map((part) => `${part}${part}`)
      .join('');
    return parseHexColor(`#${expanded}`);
  }

  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const alpha = hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) : 255;

  return createColor(red, green, blue, alpha);
}

function createColor(red, green, blue, alpha = 255) {
  const r = clampByte(red);
  const g = clampByte(green);
  const b = clampByte(blue);
  const a = clampByte(alpha);

  return {
    r,
    g,
    b,
    a,
    alpha: a / 255,
  };
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(Number(value) || 0)));
}

function toSharpColor(input, fallback) {
  const color = typeof input === 'string' || input == null ? parseColor(input, fallback) : input;
  return {
    r: color.r,
    g: color.g,
    b: color.b,
    alpha: color.alpha,
  };
}

function toSvgColor(input, fallback) {
  const color = typeof input === 'string' || input == null ? parseColor(input, fallback) : input;
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${trimAlpha(color.alpha)})`;
}

function trimAlpha(value) {
  return Number.parseFloat(Number(value).toFixed(4));
}

function colorDistance(left, right) {
  return (
    Math.abs(left.r - right.r) +
    Math.abs(left.g - right.g) +
    Math.abs(left.b - right.b) +
    Math.abs(left.a - right.a)
  );
}

module.exports = {
  colorDistance,
  parseColor,
  toSharpColor,
  toSvgColor,
};
