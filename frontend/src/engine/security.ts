/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Cybersecurity utilities for SmartPrep AI
 * Addresses Section 18: File validation, Path traversal defense,
 * CSV Formula Injection prevention, and Session Isolation.
 */

export const ALLOWED_EXTENSIONS = ['.csv', '.tsv', '.txt', '.xlsx', '.xls', '.json'] as const;
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_ROWS_LIMIT = 500000;
export const MAX_COLS_LIMIT = 2000;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  detected_format?: string;
  file_name?: string;
}

/**
 * Validates file name and extension against a strict whitelist.
 * Protects against double extensions (e.g. data.csv.exe) and null bytes.
 */
export function validateUploadFile(fileName: string, fileSize: number): FileValidationResult {
  if (!fileName || typeof fileName !== 'string') {
    return { valid: false, error: 'Nom de fichier invalide ou manquant.' };
  }

  // Null byte injection check
  if (fileName.includes('\0')) {
    return { valid: false, error: 'Caractère nul détecté dans le nom de fichier (Tentative de sécurité bloquée).' };
  }

  // Path traversal check
  if (fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
    return { valid: false, error: 'Tentative de traversée de chemin (Path Traversal) bloquée.' };
  }

  if (fileSize > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Taille du fichier (${(fileSize / (1024 * 1024)).toFixed(1)} Mo) dépasse la limite autorisée de 50 Mo.`
    };
  }

  const cleanName = fileName.trim().toLowerCase();
  const matchedExt = ALLOWED_EXTENSIONS.find((ext) => cleanName.endsWith(ext));

  if (!matchedExt) {
    // Explicitly explain rejected unstructured formats
    if (cleanName.endsWith('.pdf') || cleanName.endsWith('.png') || cleanName.endsWith('.jpg') || cleanName.endsWith('.mp3')) {
      return {
        valid: false,
        error: `Format non structuré (${cleanName.split('.').pop()}) refusé. SmartPrep AI traite uniquement les données tabulaires et structurées (CSV, TSV, TXT, Excel, JSON).`
      };
    }
    return {
      valid: false,
      error: `Format de fichier non pris en charge. Formats autorisés : ${ALLOWED_EXTENSIONS.join(', ')}.`
    };
  }

  return {
    valid: true,
    detected_format: matchedExt.replace('.', '').toUpperCase(),
    file_name: sanitizeFileName(fileName)
  };
}

/**
 * Sanitizes filename to prevent path traversal and shell injection
 */
export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Generates an isolated session ID for project storage
 */
export function generateSecureSessionId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = 'proj_';
  for (let i = 0; i < 16; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * CSV / Excel Formula Injection defense (CSV Injection / DDE).
 * If a text cell begins with '=', '+', '-', '@', '\t', or '\r',
 * spreadsheet programs can interpret it as an executable formula or command.
 * Prepending a single quote safely disarms spreadsheet evaluation.
 */
export function sanitizeCellForSpreadsheetExport(val: any): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  const dangerousPrefixes = ['=', '+', '-', '@', '\t', '\r'];
  
  // If numeric or valid number, do not escape legitimate minus signs
  if (!isNaN(Number(str)) && !str.includes('=')) {
    return str;
  }

  if (dangerousPrefixes.some((prefix) => str.startsWith(prefix))) {
    return `'${str}`;
  }
  return str;
}

/**
 * Masks sensitive values in logs or exception messages
 */
export function maskSensitiveData(input: string): string {
  // Mask potential passwords, secrets, or API keys
  return input
    .replace(/(api[_-]?key\s*[:=]\s*)["']?([^"'\s]+)["']?/gi, '$1***MASKED***')
    .replace(/(password\s*[:=]\s*)["']?([^"'\s]+)["']?/gi, '$1***MASKED***');
}
