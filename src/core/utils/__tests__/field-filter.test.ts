import { describe, it, expect } from 'vitest';
import { filterFields, parseFieldPaths } from '../field-filter.js';

describe('filterFields', () => {
  it('should return data unchanged when fields list is empty', () => {
    const data = { a: 1, b: 2 };
    expect(filterFields(data, [])).toEqual({ a: 1, b: 2 });
  });

  it('should return data unchanged when data is null', () => {
    expect(filterFields(null, ['a'])).toBeNull();
  });

  it('should return data unchanged when data is undefined', () => {
    expect(filterFields(undefined, ['a'])).toBeUndefined();
  });

  it('should extract a single top-level field', () => {
    const data = { name: 'test', volume: 100, cpc: 1.5 };
    const result = filterFields(data, ['name']);
    expect(result).toEqual({ name: 'test' });
  });

  it('should extract multiple top-level fields', () => {
    const data = { name: 'test', volume: 100, cpc: 1.5, competition: 0.8 };
    const result = filterFields(data, ['name', 'volume']);
    expect(result).toEqual({ name: 'test', volume: 100 });
  });

  it('should extract nested fields using dot notation', () => {
    const data = {
      result: {
        keyword: 'seo',
        metrics: { volume: 500, cpc: 2.0 },
      },
    };
    const result = filterFields(data, ['result.metrics.volume']);
    expect(result).toEqual({ result: { metrics: { volume: 500 } } });
  });

  it('should handle fields that do not exist in the source gracefully', () => {
    const data = { a: 1, b: 2 };
    const result = filterFields(data, ['nonexistent']);
    expect(result).toEqual({});
  });

  it('should filter fields within arrays using dot notation', () => {
    const data = {
      items: [
        { keyword: 'seo', volume: 100, cpc: 1.0 },
        { keyword: 'sem', volume: 200, cpc: 2.0 },
      ],
    };
    const result = filterFields(data, ['items.keyword']);
    expect(result).toEqual({
      items: [{ keyword: 'seo' }, { keyword: 'sem' }],
    });
  });

  it('should handle wildcard (*) to match all items in arrays', () => {
    const data = [
      { keyword: 'seo', volume: 100 },
      { keyword: 'sem', volume: 200 },
    ];
    const result = filterFields(data, ['*.keyword']);
    // wildcard on array converts result to array-like object
    expect(result[0]).toEqual({ keyword: 'seo' });
    expect(result[1]).toEqual({ keyword: 'sem' });
  });

  it('should prune empty nested objects from the result', () => {
    const data = {
      outer: {
        inner: {},
      },
      keep: 'value',
    };
    // Requesting a nested field that doesn't exist inside outer.inner
    const result = filterFields(data, ['outer.inner.missing', 'keep']);
    expect(result).toEqual({ keep: 'value' });
  });
});

describe('parseFieldPaths', () => {
  it('should return string fields as-is', () => {
    const result = parseFieldPaths(['name', 'volume']);
    expect(result).toEqual(['name', 'volume']);
  });

  it('should split bracket notation into path arrays', () => {
    const result = parseFieldPaths(['items[0]']);
    expect(result).toEqual([['items', '0']]);
  });

  it('should handle mixed regular and bracket notation', () => {
    const result = parseFieldPaths(['name', 'items[2]', 'nested.field']);
    expect(result).toEqual(['name', ['items', '2'], 'nested.field']);
  });
});
