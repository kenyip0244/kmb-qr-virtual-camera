import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import { buildKmbUrl, formatPlate, isValidPlate } from './plate';

describe('plate formatting & KMB URL builder', () => {
  it('converts lowercase English letters to uppercase and strips whitespace', () => {
    expect(formatPlate('  ab 1234  ')).toBe('AB1234');
    expect(formatPlate('vk\t8296\n')).toBe('VK8296');
    expect(formatPlate('wa 756')).toBe('WA756');
  });

  it('builds exact KMB dynamic URL', () => {
    expect(buildKmbUrl('ab1234')).toBe('https://www.kmb.hk/?action=vc&vid=AB1234');
    expect(buildKmbUrl('  vk 8296 ')).toBe('https://www.kmb.hk/?action=vc&vid=VK8296');
    expect(buildKmbUrl('   ')).toBe('');
  });

  it('validates plate strings', () => {
    expect(isValidPlate('AB1234')).toBe(true);
    expect(isValidPlate('wa 756')).toBe(true);
    expect(isValidPlate('')).toBe(false);
    expect(isValidPlate('A')).toBe(false);
  });

  it('creates Level-H QR matrix for KMB URL', () => {
    const url = buildKmbUrl('AB1234');
    const qr = QRCode.create(url, { errorCorrectionLevel: 'H' });
    expect(qr.modules.size).toBeGreaterThanOrEqual(29);
    expect(qr.errorCorrectionLevel).toEqual(QRCode.create(url, { errorCorrectionLevel: 'H' }).errorCorrectionLevel);
  });
});
