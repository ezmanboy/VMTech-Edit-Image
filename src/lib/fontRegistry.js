const fs = require('node:fs');
const path = require('node:path');
const fontkit = require('fontkit');

const FONT_FILE_PATTERN = /\.(ttf|otf)$/i;
const DEFAULT_FONT_DIRECTORIES = [
  '/usr/share/fonts/truetype/custom',
  '/srv/fonts',
].filter(Boolean);

let cachedRegistryPromise;

class FontRegistry {
  constructor(entries, directories, warnings) {
    this.entries = entries;
    this.directories = directories;
    this.warnings = warnings;
    this.byFamily = new Map();

    for (const entry of entries) {
      const key = normalizeFamilyName(entry.family);
      const familyEntries = this.byFamily.get(key) ?? [];
      familyEntries.push(entry);
      this.byFamily.set(key, familyEntries);
    }
  }

  listFamilies() {
    return Array.from(
      new Set(
        this.entries
          .map((entry) => entry.family)
          .filter(Boolean),
      ),
    ).sort((left, right) => left.localeCompare(right));
  }

  resolveFont(request = {}) {
    const familyKey = normalizeFamilyName(request.family);
    const preferredEntries = familyKey ? this.byFamily.get(familyKey) ?? [] : [];
    const candidateEntries = preferredEntries.length > 0 ? preferredEntries : this.entries;

    if (candidateEntries.length === 0) {
      throw new Error(
        `No fonts were discovered. Expected fonts in ${this.directories.length > 0 ? this.directories.join(', ') : 'the configured directories'}.`,
      );
    }

    let bestEntry = candidateEntries[0];
    let bestScore = Number.NEGATIVE_INFINITY;

    for (const entry of candidateEntries) {
      const score = scoreEntry(entry, request, preferredEntries.length > 0);
      if (score > bestScore) {
        bestEntry = entry;
        bestScore = score;
      }
    }

    return bestEntry;
  }
}

async function getFontRegistry(options = {}) {
  if (!cachedRegistryPromise || options.refresh) {
    cachedRegistryPromise = Promise.resolve().then(() => buildRegistry(resolveFontDirectories(options.directories)));
  }
  return cachedRegistryPromise;
}

async function buildRegistry(directories) {
  const warnings = [];
  const entries = [];

  for (const directory of directories) {
    if (!fs.existsSync(directory)) {
      warnings.push(`Font directory not found: ${directory}`);
      continue;
    }

    for (const filePath of walkFontFiles(directory)) {
      try {
        const font = fontkit.openSync(filePath);
        entries.push(createEntry(filePath, font));
      } catch (error) {
        warnings.push(`Failed to index font ${filePath}: ${error.message}`);
      }
    }
  }

  entries.sort((left, right) => {
    if (left.family !== right.family) {
      return left.family.localeCompare(right.family);
    }
    if (left.weight !== right.weight) {
      return left.weight - right.weight;
    }
    return left.style.localeCompare(right.style);
  });

  return new FontRegistry(entries, directories, warnings);
}

function createEntry(filePath, font) {
  const subfamily = font.subfamilyName || '';
  const family = font.familyName || font.fullName || path.parse(filePath).name;
  const weight = normalizeWeight(font['OS/2']?.usWeightClass, subfamily, filePath);
  const style = normalizeStyle(font, subfamily, filePath);

  return {
    filePath,
    family,
    fullName: font.fullName || family,
    postscriptName: font.postscriptName || family,
    subfamily,
    weight,
    style,
    font,
  };
}

function walkFontFiles(directory) {
  const entries = [];

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      entries.push(...walkFontFiles(entryPath));
      continue;
    }

    if (FONT_FILE_PATTERN.test(entry.name)) {
      entries.push(entryPath);
    }
  }

  return entries;
}

function normalizeWeight(weight, subfamily, filePath) {
  if (Number.isFinite(weight) && weight > 0) {
    return Number(weight);
  }

  const source = `${subfamily} ${filePath}`.toLowerCase();

  if (source.includes('thin')) return 100;
  if (source.includes('extra light') || source.includes('ultra light')) return 200;
  if (source.includes('light')) return 300;
  if (source.includes('medium')) return 500;
  if (source.includes('semi bold') || source.includes('demi bold')) return 600;
  if (source.includes('bold')) return 700;
  if (source.includes('extra bold') || source.includes('ultra bold')) return 800;
  if (source.includes('black') || source.includes('heavy')) return 900;

  return 400;
}

function normalizeStyle(font, subfamily, filePath) {
  const source = `${subfamily} ${filePath}`.toLowerCase();
  const italicAngle = typeof font.italicAngle === 'number' ? font.italicAngle : 0;
  return italicAngle !== 0 || source.includes('italic') || source.includes('oblique') ? 'italic' : 'normal';
}

function normalizeFamilyName(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function scoreEntry(entry, request, preferredFamily) {
  const requestedWeight = Number(request.weight || 400);
  const requestedStyle = request.style === 'italic' ? 'italic' : 'normal';
  const coverage = measureCoverage(entry.font, request.text);
  const familyBonus = preferredFamily ? 2000 : 0;
  const styleBonus = entry.style === requestedStyle ? 200 : 0;
  const weightPenalty = Math.abs(entry.weight - requestedWeight);
  return familyBonus + coverage * 1000 + styleBonus - weightPenalty;
}

function measureCoverage(font, text) {
  const sample = String(text ?? '');
  if (!sample) {
    return 1;
  }

  let total = 0;
  let covered = 0;

  for (const character of Array.from(sample)) {
    if (!character.trim()) {
      continue;
    }
    total += 1;
    if (hasGlyph(font, character)) {
      covered += 1;
    }
  }

  return total === 0 ? 1 : covered / total;
}

function hasGlyph(font, text) {
  for (const character of Array.from(String(text))) {
    const codePoint = character.codePointAt(0);
    if (typeof font.hasGlyphForCodePoint === 'function') {
      if (!font.hasGlyphForCodePoint(codePoint)) {
        return false;
      }
      continue;
    }

    const glyph = font.glyphForCodePoint(codePoint);
    if (!glyph || glyph.id === 0) {
      return false;
    }
  }

  return true;
}

function resolveFontDirectories(directories) {
  const configured =
    directories ??
    process.env.VMTECH_EDIT_IMAGE_FONT_DIRS?.split(path.delimiter).filter(Boolean) ??
    DEFAULT_FONT_DIRECTORIES;

  return Array.from(new Set(configured.map((directory) => path.resolve(directory))));
}

module.exports = {
  DEFAULT_FONT_DIRECTORIES,
  FontRegistry,
  getFontRegistry,
  hasGlyph,
  normalizeFamilyName,
  resolveFontDirectories,
};
