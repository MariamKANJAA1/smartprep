/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { MAX_COLS_LIMIT, MAX_ROWS_LIMIT } from './security';

export interface ParseOptions {
  delimiter?: string;
  hasHeaders?: boolean;
  sheetName?: string;
  missingValueTokens?: string[];
}

export interface ParseResult {
  headers: string[];
  rows: Record<string, any>[];
  detectedDelimiter?: string;
  totalRows: number;
  totalColumns: number;
  sheetNames?: string[];
  warnings: string[];
}

const DEFAULT_MISSING_TOKENS = [
  '',
  'na',
  'n/a',
  'nan',
  'null',
  'none',
  '?',
  '-',
  'missing',
  'aucun',
  'vide'
];

/**
 * Sniffs the most likely delimiter from a CSV string
 */
export function sniffDelimiter(text: string): string {
  const sampleLines = text.split(/\r?\n/).slice(0, 10).filter((l) => l.trim().length > 0);
  if (sampleLines.length === 0) return ',';

  const delimiters = [',', ';', '\t', '|'];
  const counts: Record<string, number[]> = { ',': [], ';': [], '\t': [], '|': [] };

  for (const line of sampleLines) {
    for (const d of delimiters) {
      // Count occurrences outside quotes
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') inQuotes = !inQuotes;
        else if (line[i] === d && !inQuotes) count++;
      }
      counts[d].push(count);
    }
  }

  // Find delimiter with highest positive, consistent count across rows
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const d of delimiters) {
    const list = counts[d];
    if (list.length === 0) continue;
    const allPositive = list.every((c) => c > 0);
    const avg = list.reduce((a, b) => a + b, 0) / list.length;
    // Check consistency (all equal or low variance)
    const isConsistent = list.every((c) => c === list[0]);
    let score = avg;
    if (allPositive) score += 10;
    if (isConsistent && avg > 0) score += 20;

    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = d;
    }
  }

  return bestDelimiter;
}

/**
 * Normalizes values: trims, replaces missing tokens with null, converts European decimals if appropriate
 */
export function normalizeValue(raw: any, missingTokens = DEFAULT_MISSING_TOKENS): any {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return isNaN(raw) ? null : raw;
  if (typeof raw === 'boolean') return raw;

  const str = String(raw).trim();
  const lower = str.toLowerCase();

  if (missingTokens.includes(lower)) {
    return null;
  }

  // European decimal check: e.g. "1250,50" -> 1250.50 if it matches numeric pattern
  if (/^-?\d+,\d+$/.test(str)) {
    const candidate = Number(str.replace(',', '.'));
    if (!isNaN(candidate)) return candidate;
  }

  // Standard numeric check
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(str)) {
    const num = Number(str);
    if (!isNaN(num)) return num;
  }

  return str;
}

/**
 * Parses CSV or TSV string into structured JSON records
 */
export function parseCSV(text: string, options: ParseOptions = {}): ParseResult {
  const warnings: string[] = [];
  const delimiter = options.delimiter || sniffDelimiter(text);

  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { headers: [], rows: [], totalRows: 0, totalColumns: 0, detectedDelimiter: delimiter, warnings: ['Fichier vide.'] };
  }

  // Parse header line respecting quotes
  function parseLine(line: string, delim: string): string[] {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === delim && !inQuotes) {
        values.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current);
    return values;
  }

  const rawHeaders = parseLine(lines[0], delimiter);
  const headers: string[] = [];
  const seenHeaders = new Set<string>();

  // Sanitize headers and handle duplicates / empties
  rawHeaders.forEach((h, idx) => {
    let clean = (h || '').trim().replace(/^['"]|['"]$/g, '');
    if (!clean) clean = `colonne_${idx + 1}`;
    let finalName = clean;
    let counter = 1;
    while (seenHeaders.has(finalName)) {
      finalName = `${clean}_${counter++}`;
      warnings.push(`En-tête dupliqué renommé en '${finalName}'.`);
    }
    seenHeaders.add(finalName);
    headers.push(finalName);
  });

  if (headers.length > MAX_COLS_LIMIT) {
    throw new Error(`Nombre de colonnes (${headers.length}) dépasse la limite de ${MAX_COLS_LIMIT}.`);
  }

  const rows: Record<string, any>[] = [];
  const maxRowsToParse = Math.min(lines.length - 1, MAX_ROWS_LIMIT);

  for (let i = 1; i <= maxRowsToParse; i++) {
    const cells = parseLine(lines[i], delimiter);
    const row: Record<string, any> = {};

    headers.forEach((h, colIdx) => {
      const cellVal = cells[colIdx];
      row[h] = normalizeValue(cellVal, options.missingValueTokens);
    });

    rows.push(row);
  }

  return {
    headers,
    rows,
    detectedDelimiter: delimiter,
    totalRows: rows.length,
    totalColumns: headers.length,
    warnings
  };
}

/**
 * Parses Excel (.xlsx, .xls) using SheetJS
 */
export function parseExcel(dataBuffer: ArrayBuffer | Uint8Array, options: ParseOptions = {}): ParseResult {
  const workbook = XLSX.read(dataBuffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  if (sheetNames.length === 0) {
    throw new Error('Le classeur Excel ne contient aucune feuille.');
  }

  const selectedSheet = options.sheetName && sheetNames.includes(options.sheetName)
    ? options.sheetName
    : sheetNames[0];

  const worksheet = workbook.Sheets[selectedSheet];
  const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, {
    header: 1,
    defval: null,
    blankrows: false
  }) as any[][];

  if (jsonData.length === 0) {
    return {
      headers: [],
      rows: [],
      totalRows: 0,
      totalColumns: 0,
      sheetNames,
      warnings: ['Feuille Excel vide.']
    };
  }

  const rawHeaders = jsonData[0] as string[];
  const headers: string[] = [];
  const seenHeaders = new Set<string>();
  const warnings: string[] = [];

  rawHeaders.forEach((h, idx) => {
    let clean = (h !== null && h !== undefined ? String(h).trim() : '');
    if (!clean) clean = `colonne_${idx + 1}`;
    let finalName = clean;
    let counter = 1;
    while (seenHeaders.has(finalName)) {
      finalName = `${clean}_${counter++}`;
    }
    seenHeaders.add(finalName);
    headers.push(finalName);
  });

  const rows: Record<string, any>[] = [];
  for (let r = 1; r < jsonData.length; r++) {
    const rawRow = jsonData[r];
    const row: Record<string, any> = {};
    headers.forEach((h, colIdx) => {
      row[h] = normalizeValue(rawRow ? rawRow[colIdx] : null, options.missingValueTokens);
    });
    rows.push(row);
  }

  return {
    headers,
    rows,
    totalRows: rows.length,
    totalColumns: headers.length,
    sheetNames,
    warnings
  };
}

/**
 * Parses structured JSON array of records
 */
export function parseJSONRecords(text: string): ParseResult {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('Le JSON importé doit être une liste de records (Array of objects).');
  }

  if (parsed.length === 0) {
    return { headers: [], rows: [], totalRows: 0, totalColumns: 0, warnings: ['Tableau JSON vide.'] };
  }

  const headersSet = new Set<string>();
  parsed.forEach((item) => {
    if (typeof item === 'object' && item !== null) {
      Object.keys(item).forEach((k) => headersSet.add(k));
    }
  });

  const headers = Array.from(headersSet);
  const rows: Record<string, any>[] = parsed.map((item) => {
    const row: Record<string, any> = {};
    headers.forEach((h) => {
      row[h] = normalizeValue(item[h]);
    });
    return row;
  });

  return {
    headers,
    rows,
    totalRows: rows.length,
    totalColumns: headers.length,
    warnings: []
  };
}
