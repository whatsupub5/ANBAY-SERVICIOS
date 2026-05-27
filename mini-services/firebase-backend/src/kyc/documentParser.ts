/**
 * ANBAY Servicios — Document Parser
 *
 * Parses raw OCR text from Google Cloud Vision API to extract structured data
 * from Colombian (CC/CE/TP) and Venezuelan (PP/VENE) identity documents.
 */

import type { DocumentType, OCRResult } from '../types';

// ─── Regex patterns for CO/VE documents ─────────────────────────

const PATTERNS = {
  // Colombian CC: 1234567890 (10 digits)
  colombianCC: /\b(\d{6,10})\b/,

  // Colombian CE: AB123456 or similar
  colombianCE: /\b([A-Z]?\d{6,8})\b/,

  // Venezuelan PP (Cédula): V-12345678 or E-12345678 or P-12345678
  venezuelanPP: /\b([VEP])[-\s]?(\d{6,9})\b/i,

  // Date patterns (DD/MM/YYYY or YYYY-MM-DD)
  dates: [
    /(\d{2})[\/\-](\d{2})[\/\-](\d{4})/g,
  ],

  // Name patterns
  namePrefixes: [
    'NOMBRE', 'APELLIDO', 'NOMBRES', 'APELLIDOS',
    'NAME', 'PRIMER NOMBRE', 'SEGUNDO NOMBRE',
  ],
};

/**
 * Detecta el tipo de documento (colombiano o venezolano) basado en texto OCR.
 */
export function detectDocumentType(
  text: string,
): { type: DocumentType; confidence: number } {
  const upper = text.toUpperCase();

  // Colombian indicators
  const colombianSignals = [
    'REPÚBLICA DE COLOMBIA', 'REPUBLICA DE COLOMBIA',
    'CÉDULA DE CIUDADANÍA', 'CEDULA DE CIUDADANIA',
    'CÉDULA DE EXTRANJERÍA', 'CEDULA DE EXTRANJERIA',
    'DIRECCIÓN NACIONAL', 'REGISTRO CIVIL',
    'MINISTERIO DEL INTERIOR',
  ];

  // Venezuelan indicators
  const venezuelanSignals = [
    'REPÚBLICA BOLIVARIANA', 'REPUBLICA BOLIVARIANA',
    'CÉDULA DE IDENTIDAD', 'CEDULA DE IDENTIDAD',
    'VENEZUELA', 'SAIME', 'CONSEJO NACIONAL ELECTORAL',
    'CNE', 'ADMINISTRACIÓN DE IDENTIDAD',
  ];

  let colombianScore = 0;
  let venezuelanScore = 0;

  for (const signal of colombianSignals) {
    if (upper.includes(signal)) colombianScore += 2;
  }
  for (const signal of venezuelanSignals) {
    if (upper.includes(signal)) venezuelanScore += 2;
  }

  // Check for PP number patterns
  const ppMatch = upper.match(PATTERNS.venezuelanPP);
  if (ppMatch) venezuelanScore += 3;

  // Check for CC number patterns
  const ccMatch = text.match(/\b\d{8,10}\b/);
  if (ccMatch && colombianScore > 0) colombianScore += 2;

  const total = colombianScore + venezuelanScore;
  if (total === 0) {
    return { type: 'CC', confidence: 0.1 }; // Default fallback
  }

  if (venezuelanScore > colombianScore) {
    return { type: 'PP', confidence: venezuelanScore / total };
  }

  // Distinguish CC vs CE
  if (text.match(/[A-Z]\d{6,8}/)) {
    return { type: 'CE', confidence: colombianScore / total };
  }

  return { type: 'CC', confidence: colombianScore / total };
}

/**
 * Extract the document number from OCR text.
 */
export function extractDocumentNumber(
  text: string,
  docType: DocumentType,
): string | null {
  if (docType === 'PP') {
    const ppMatch = text.toUpperCase().match(/\b([VEP])[-\s]?(\d{6,9})\b/);
    return ppMatch ? `${ppMatch[1]}-${ppMatch[2]}` : null;
  }

  if (docType === 'CC' || docType === 'CE') {
    // Try to find a standalone number (7-10 digits)
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    for (const line of lines) {
      const clean = line.replace(/[^0-9]/g, '');
      if (clean.length >= 7 && clean.length <= 10 && /^\d+$/.test(clean)) {
        return clean;
      }
    }
  }

  return null;
}

/**
 * Extract full name from OCR text.
 */
export function extractFullName(text: string): string | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  for (const line of lines) {
    const upper = line.toUpperCase();

    // Look for lines that look like names (2+ capitalized words, no numbers)
    if (PATTERNS.namePrefixes.some((prefix) => upper.includes(prefix))) {
      continue; // Skip lines with field labels
    }

    // Name-like: 2-5 words, each starting with uppercase
    const words = line.split(/\s+/).filter((w) => w.length > 2);
    const nameWords = words.filter((w) => /^[A-ZÁÉÍÓÚÑÜ]+$/i.test(w));

    if (nameWords.length >= 2 && nameWords.length <= 5) {
      return nameWords.join(' ');
    }
  }

  return null;
}

/**
 * Extract dates from OCR text.
 */
export function extractDates(
  text: string,
): { dateOfBirth?: string; dateOfExpiry?: string } {
  const result: { dateOfBirth?: string; dateOfExpiry?: string } = {};
  const dateRegex = /(\d{2})[\/\-](\d{2})[\/\-](\d{4})/g;
  const matches: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = dateRegex.exec(text)) !== null) {
    // Convert to ISO format: YYYY-MM-DD
    matches.push(`${match[3]}-${match[2]}-${match[1]}`);
  }

  if (matches.length >= 1) {
    // First date is likely date of birth (older)
    result.dateOfBirth = matches[0];
  }
  if (matches.length >= 2) {
    // Second date is likely expiry (more recent)
    result.dateOfExpiry = matches[1];
  }

  return result;
}

/**
 * Parse raw OCR text into a structured OCRResult.
 */
export function parseOCRResult(rawText: string, imageUri: string): OCRResult {
  const { type, confidence } = detectDocumentType(rawText);
  const documentNumber = extractDocumentNumber(rawText, type);
  const fullName = extractFullName(rawText);
  const dates = extractDates(rawText);

  return {
    rawText,
    fields: {
      documentType: type,
      documentNumber: documentNumber || undefined,
      fullName: fullName || undefined,
      dateOfBirth: dates.dateOfBirth,
      dateOfExpiry: dates.dateOfExpiry,
    },
    confidence,
    processedAt: new Date().toISOString(),
    imageUri,
  };
}
