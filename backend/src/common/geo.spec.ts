import { haversineMeters, isWithinRadius } from './geo';

describe('haversineMeters', () => {
  it('returns 0 for identical points', () => {
    expect(haversineMeters(6.9271, 79.8612, 6.9271, 79.8612)).toBe(0);
  });

  it('measures one degree of latitude as about 111.19 km', () => {
    const d = haversineMeters(0, 0, 1, 0);
    expect(Math.abs(d - 111_195)).toBeLessThan(5);
  });

  it('is symmetric', () => {
    const a = haversineMeters(6.9271, 79.8612, 7.2906, 80.6337);
    const b = haversineMeters(7.2906, 80.6337, 6.9271, 79.8612);
    expect(a).toBeCloseTo(b, 6);
  });

  it('computes Colombo to Kandy as roughly 94 km', () => {
    const d = haversineMeters(6.9271, 79.8612, 7.2906, 80.6337);
    expect(d).toBeGreaterThan(90_000);
    expect(d).toBeLessThan(98_000);
  });
});

describe('isWithinRadius', () => {
  const lat = 6.9271;
  const lng = 79.8612;

  it('accepts a point about 22 m away for a 100 m radius', () => {
    expect(isWithinRadius(lat, lng, lat + 0.0002, lng, 100)).toBe(true);
  });

  it('rejects a point about 111 m away for a 100 m radius', () => {
    expect(isWithinRadius(lat, lng, lat + 0.001, lng, 100)).toBe(false);
  });

  it('accepts the exact center', () => {
    expect(isWithinRadius(lat, lng, lat, lng, 10)).toBe(true);
  });
});
