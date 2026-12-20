import { toCsv } from './csv';

describe('toCsv', () => {
  it('writes headers, rows and keeps numbers unprefixed', () => {
    const csv = toCsv(['a', 'b'], [['x', -79.86]]);
    expect(csv).toBe('\uFEFFa,b\r\nx,-79.86\r\n');
  });

  it('quotes commas and escapes quotes', () => {
    const csv = toCsv(['a'], [['he said "hi", ok']]);
    expect(csv).toContain('"he said ""hi"", ok"');
  });

  it('neutralizes formula injection in text', () => {
    const csv = toCsv(['a'], [['=SUM(A1)']]);
    expect(csv).toContain("'=SUM(A1)");
  });

  it('renders null and dates', () => {
    const csv = toCsv(['a', 'b'], [[null, new Date('2025-01-01T00:00:00.000Z')]]);
    expect(csv).toContain(',2025-01-01T00:00:00.000Z');
  });
});
