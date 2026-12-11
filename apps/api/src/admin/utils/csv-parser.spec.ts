import { BadRequestException } from '@nestjs/common';
import { ProductUnit } from '@bozorlik/shared';
import { parseCatalogCsv, parseCsvLine } from './csv-parser';

describe('CSV Catalog Parser', () => {
  it('parses quoted CSV fields with escaped quotes and commas', () => {
    const cells = parseCsvLine(
      '"Qizil olma, sara", "Яблоки ""Голден""", meva-sabzavotlar, KG, 18500, SKU-101',
    );
    expect(cells).toEqual([
      'Qizil olma, sara',
      'Яблоки "Голден"',
      'meva-sabzavotlar',
      'KG',
      '18500',
      'SKU-101',
    ]);
  });

  it('parses valid multi-row catalog CSV with BOM and CRLF', () => {
    const csv =
      '\uFEFFnameUz,nameRu,categorySlug,unit,price,sku\r\n' +
      'Qizil olma,Яблоки красные,meva-sabzavotlar,KG,16000,SKU-001\r\n' +
      'Sut Musaffo 1L,Молоко Musaffo 1л,sut-nonushta,LITER,14500,SKU-002\r\n' +
      '"Non, tandir patir","Лепёшка горячая",non-pishiriqlar,PIECE,5000,\r\n';

    const { rows, errors } = parseCatalogCsv(csv);

    expect(errors).toHaveLength(0);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      nameUz: 'Qizil olma',
      nameRu: 'Яблоки красные',
      categorySlug: 'meva-sabzavotlar',
      unit: ProductUnit.KG,
      price: 16000,
      sku: 'SKU-001',
    });
    expect(rows[2].sku).toBeNull();
  });

  it('collects row-level errors for invalid unit or price while keeping valid rows', () => {
    const csv = [
      'nameUz,nameRu,categorySlug,unit,price,sku',
      'Valid Olma,Яблоки,meva-sabzavotlar,KG,15000,SKU-1',
      'Bad Unit,Неверно,meva-sabzavotlar,GRAM,15000,SKU-2',
      'Bad Price,Цена,meva-sabzavotlar,PIECE,-500,SKU-3',
      ',Missing Uz,meva-sabzavotlar,PIECE,5000,SKU-4',
    ].join('\n');

    const { rows, errors } = parseCatalogCsv(csv);

    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(3);
    expect(errors.map((e) => e.rowNumber)).toEqual([3, 4, 5]);
  });

  it('throws BadRequestException when required CSV headers are missing', () => {
    expect(() =>
      parseCatalogCsv('nameUz,categorySlug,price\nOlma,meva,15000'),
    ).toThrow(BadRequestException);
  });
});
