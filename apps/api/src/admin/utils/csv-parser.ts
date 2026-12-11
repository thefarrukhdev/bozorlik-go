import { BadRequestException } from '@nestjs/common';
import { ProductUnit } from '@bozorlik/shared';

export interface ParsedCatalogCsvRow {
  rowNumber: number;
  nameUz: string;
  nameRu: string;
  categorySlug: string;
  unit: ProductUnit;
  price: number;
  sku: string | null;
  descriptionUz: string | null;
  descriptionRu: string | null;
  branchId: string | null;
  inStock: boolean;
}

export interface CsvParseResult {
  rows: ParsedCatalogCsvRow[];
  errors: Array<{ rowNumber: number; message: string }>;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  result.push(current.trim());
  return result;
}

export function parseCatalogCsv(csvInput: string): CsvParseResult {
  const cleaned = csvInput.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new BadRequestException('CSV matni bo‘sh');
  }

  const rawLines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length < 2) {
    throw new BadRequestException(
      'CSV faylda sarlavha va kamida bitta ma’lumot qatori bo‘lishi kerak',
    );
  }

  const headers = parseCsvLine(rawLines[0]).map((h) => h.trim());
  const requiredHeaders = ['nameUz', 'nameRu', 'categorySlug', 'unit', 'price'];

  for (const req of requiredHeaders) {
    if (!headers.includes(req)) {
      throw new BadRequestException(
        `CSV sarlavhasida majburiy ustun yetishmayapti: ${req}`,
      );
    }
  }

  const colIndex = new Map<string, number>();
  headers.forEach((h, idx) => colIndex.set(h, idx));

  const validUnits = new Set<string>(Object.values(ProductUnit));
  const rows: ParsedCatalogCsvRow[] = [];
  const errors: Array<{ rowNumber: number; message: string }> = [];

  for (let i = 1; i < rawLines.length; i += 1) {
    const rowNumber = i + 1;
    const cells = parseCsvLine(rawLines[i]);

    const getCell = (col: string): string => {
      const idx = colIndex.get(col);
      return idx !== undefined && idx < cells.length ? cells[idx].trim() : '';
    };

    const nameUz = getCell('nameUz');
    const nameRu = getCell('nameRu');
    const categorySlug = getCell('categorySlug');
    const unitRaw = getCell('unit').toUpperCase();
    const priceRaw = getCell('price');
    const sku = getCell('sku') || null;
    const descriptionUz = getCell('descriptionUz') || null;
    const descriptionRu = getCell('descriptionRu') || null;
    const branchId = getCell('branchId') || null;
    const inStockRaw = getCell('inStock').toLowerCase();

    if (!nameUz || !nameRu) {
      errors.push({
        rowNumber,
        message: 'nameUz va nameRu bo‘sh bo‘lmasligi kerak',
      });
      continue;
    }

    if (!categorySlug) {
      errors.push({
        rowNumber,
        message: 'categorySlug ko‘rsatilishi shart',
      });
      continue;
    }

    if (!validUnits.has(unitRaw)) {
      errors.push({
        rowNumber,
        message: `Noto‘g‘ri unit: "${unitRaw}". Ruxsat etilgan: PIECE, KG, LITER`,
      });
      continue;
    }

    const price = Math.round(Number(priceRaw));
    if (!Number.isFinite(price) || price <= 0) {
      errors.push({
        rowNumber,
        message: `Noto‘g‘ri price: "${priceRaw}". Musbat son bo‘lishi shart`,
      });
      continue;
    }

    const inStock =
      inStockRaw === '' || inStockRaw === 'true' || inStockRaw === '1';

    rows.push({
      rowNumber,
      nameUz,
      nameRu,
      categorySlug,
      unit: unitRaw as ProductUnit,
      price,
      sku,
      descriptionUz,
      descriptionRu,
      branchId,
      inStock,
    });
  }

  return { rows, errors };
}
