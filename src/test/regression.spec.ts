import { describe, it, expect } from 'vitest';
import svgps, {
  parse,
  circleToPath,
  ellipseToPath,
  rectToPath,
  polygonToPath,
  lineToPath,
} from '../lib';
import type { Icon, IcomoonIcon } from '../lib';

describe('Exports', () => {
  it('exposes parse as both named and default export', () => {
    expect(typeof parse).toBe('function');
    expect(svgps).toBe(parse);
  });

  it('exposes the shape utils at runtime', () => {
    expect(circleToPath({ cx: 1, cy: 1, r: 1 })).toBe(
      'M 1 1 m -1, 0a 1 1 0 1 0 2 0a 1 1 0 1 0 -2 0',
    );
    expect(ellipseToPath({ cx: 12, cy: 5, rx: 9, ry: 3 })).toBe(
      'M 12 5 m -9, 0a 9 3 0 1 0 18 0a 9 3 0 1 0 -18 0',
    );
    expect(rectToPath({ x: 0, y: 0, width: 2, height: 2 })).toBe(
      'M 0 0, 0 2, 2 2, 2 0, 0 0',
    );
    expect(polygonToPath('0 0 1 1')).toBe('M0 0 1 1');
    expect(lineToPath({ x1: 0, y1: 0, x2: 1, y2: 1 })).toBe('M 0 0, 1 1');
  });
});

describe('viewBox', () => {
  it('derives width/height from viewBox when attributes are missing', () => {
    const result = parse(
      '<svg viewBox="0 0 24 32"><path d="M0 0h1"/></svg>',
    ) as Icon;
    expect(result.width).toBe(24);
    expect(result.height).toBe(32);
  });

  it('accepts comma and multi-space separated viewBox values', () => {
    const result = parse(
      '<svg viewBox="0,0,  48 , 16"><path d="M0 0h1"/></svg>',
    ) as Icon;
    expect(result.width).toBe(48);
    expect(result.height).toBe(16);
  });

  it('icomoon template works without a viewBox', () => {
    const result = parse(
      '<svg width="32" height="32"><path d="M0 0h32"/></svg>',
      { template: 'icomoon' },
    ) as IcomoonIcon;
    expect(result.icon.width).toBe(1024);
    expect(result.icon.paths).toEqual(['M0 0h1024']);
  });
});

describe('circleToPath', () => {
  it('does not produce NaN when r is missing', () => {
    expect(circleToPath({ cx: 5, cy: 5 })).not.toContain('NaN');
  });
});

describe('rectToPath', () => {
  it('keeps the plain output when there is no radius', () => {
    expect(rectToPath({ x: 1, y: 2, width: 3, height: 4 })).toBe(
      'M 1 2, 1 6, 4 6, 4 2, 1 2',
    );
    expect(rectToPath({ x: 1, y: 2, width: 3, height: 4, rx: 0 })).toBe(
      'M 1 2, 1 6, 4 6, 4 2, 1 2',
    );
  });

  it('rounds corners with rx', () => {
    expect(rectToPath({ x: 0, y: 0, width: 20, height: 10, rx: 2 })).toBe(
      'M 2 0 H 18 A 2 2 0 0 1 20 2 V 8 A 2 2 0 0 1 18 10 H 2 A 2 2 0 0 1 0 8 V 2 A 2 2 0 0 1 2 0 Z',
    );
  });

  it('uses ry for rx when only ry is set', () => {
    expect(rectToPath({ width: 20, height: 10, ry: 3 })).toBe(
      rectToPath({ width: 20, height: 10, rx: 3, ry: 3 }),
    );
  });

  it('clamps radii to half of the size', () => {
    expect(rectToPath({ width: 10, height: 10, rx: 100 })).toBe(
      rectToPath({ width: 10, height: 10, rx: 5, ry: 5 }),
    );
  });

  it('ignores invalid radii', () => {
    expect(rectToPath({ width: 10, height: 10, rx: NaN })).toBe(
      rectToPath({ width: 10, height: 10 }),
    );
  });

  it('is used for <rect rx> inside parse', () => {
    const result = parse(
      '<svg viewBox="0 0 20 10"><rect width="20" height="10" rx="2" ry="1"/></svg>',
    ) as Icon;
    expect(result.paths[0]).toContain('A 2 1 0 0 1');
    expect(result.attrs[0]).toEqual({});
  });
});

describe('icomoon preserveColors', () => {
  const svg =
    '<svg viewBox="0 0 24 24" stroke="#00f"><path d="M0 0h1" fill="#f00"/><path d="M1 1h1" fill="#f00"/></svg>';

  it('removes a fill/stroke shared by every path by default', () => {
    const result = parse(svg, { template: 'icomoon' }) as IcomoonIcon;
    expect(result.icon.attrs).toEqual([{}, {}]);
  });

  it('keeps colors when preserveColors is true', () => {
    const result = parse(svg, {
      template: 'icomoon',
      preserveColors: true,
    }) as IcomoonIcon;
    expect(result.icon.attrs).toEqual([
      { stroke: '#00f', fill: '#f00' },
      { stroke: '#00f', fill: '#f00' },
    ]);
  });
});

describe('scale', () => {
  const svg =
    '<svg width="24" height="24" viewBox="0 0 24 24" stroke-width="2"><line x1="12" y1="8" x2="12" y2="16"/><path d="M0.1 0.1h0.2" stroke-width="1.5"/></svg>';

  it('scales paths, size, viewBox and strokeWidth', () => {
    expect(parse(svg, { scale: 3 })).toEqual({
      width: 72,
      height: 72,
      viewBox: '0 0 72 72',
      paths: ['M36 24L36 48', 'M0.3 0.3h0.6'],
      attrs: [{}, { strokeWidth: 4.5 }],
      svgAttrs: { strokeWidth: 6 },
    });
  });

  it('applies element transforms before scaling', () => {
    const result = parse(
      '<svg viewBox="0 0 10 10"><rect width="2" height="2" transform="translate(4 4)"/></svg>',
      { scale: 2 },
    ) as Icon;
    expect(result.paths[0]).toBe('M8 8L8 12 12 12 12 8 8 8');
    expect(result.attrs[0]).toEqual({});
  });

  it('leaves the output untouched when scale is not set', () => {
    expect(parse(svg)).toEqual(parse(svg, {}));
  });

  it('is ignored by the icomoon template', () => {
    expect(parse(svg, { template: 'icomoon', scale: 5 })).toEqual(
      parse(svg, { template: 'icomoon' }),
    );
  });

  it.each([0, -1, NaN, Infinity])('rejects an invalid scale (%s)', (scale) => {
    expect(() => parse(svg, { scale })).toThrow(RangeError);
  });
});

describe('ellipseToPath', () => {
  it('converts rx and ry into two half-arcs', () => {
    expect(ellipseToPath({ cx: 12, cy: 5, rx: 9, ry: 3 })).toBe(
      'M 12 5 m -9, 0a 9 3 0 1 0 18 0a 9 3 0 1 0 -18 0',
    );
  });

  it('matches circleToPath when rx equals ry', () => {
    expect(ellipseToPath({ cx: 6, cy: 8, rx: 4, ry: 4 })).toBe(
      circleToPath({ cx: 6, cy: 8, r: 4 }),
    );
  });

  it('copies the defined radius when the other is omitted (SVG 2 auto)', () => {
    expect(ellipseToPath({ cx: 5, cy: 5, rx: 4 })).toBe(
      ellipseToPath({ cx: 5, cy: 5, rx: 4, ry: 4 }),
    );
    expect(ellipseToPath({ cx: 5, cy: 5, ry: 3 })).toBe(
      ellipseToPath({ cx: 5, cy: 5, rx: 3, ry: 3 }),
    );
  });

  it('preserves explicit zero radius instead of copying the other radius', () => {
    expect(ellipseToPath({ cx: 5, cy: 5, rx: 0, ry: 3 })).toBe(
      'M 5 5 m -0, 0a 0 3 0 1 0 0 0a 0 3 0 1 0 -0 0',
    );
    expect(ellipseToPath({ cx: 5, cy: 5, rx: 4, ry: 0 })).toBe(
      'M 5 5 m -4, 0a 4 0 0 1 0 8 0a 4 0 0 1 0 -8 0',
    );
  });

  it('does not produce NaN for missing, negative, or invalid inputs', () => {
    expect(ellipseToPath({})).toBe(
      'M 0 0 m -0, 0a 0 0 0 1 0 0 0a 0 0 0 1 0 -0 0',
    );
    expect(
      ellipseToPath({ cx: NaN, cy: Infinity, rx: -3, ry: NaN }),
    ).not.toContain('NaN');
  });

  it('parses <ellipse> alongside other shapes', () => {
    const result = parse(
      '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14"/></svg>',
    ) as Icon;
    expect(result.paths).toEqual([
      'M 12 5 m -9, 0a 9 3 0 1 0 18 0a 9 3 0 1 0 -18 0',
      'M3 5v14',
    ]);
    expect(result.attrs).toEqual([{}, {}]);
  });

  it('parses an SVG containing only an <ellipse> without throwing', () => {
    const result = parse(
      '<svg viewBox="0 0 24 24"><ellipse cx="10" cy="5" rx="8" ry="3"/></svg>',
    ) as Icon;
    expect(result.paths).toEqual([
      'M 10 5 m -8, 0a 8 3 0 1 0 16 0a 8 3 0 1 0 -16 0',
    ]);
    expect(result.attrs).toEqual([{}]);
  });

  it('supports scale and icomoon template for <ellipse>', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/></svg>';
    const scaled = parse(svg, { scale: 2 }) as Icon;
    expect(scaled.width).toBe(48);
    expect(scaled.paths).toEqual([
      'M24 10m-18 0a18 6 0 1 0 36 0 18 6 0 1 0-36 0',
    ]);

    const moon = parse(svg, { template: 'icomoon' }) as IcomoonIcon;
    expect(moon.icon.width).toBe(1024);
    expect(moon.icon.paths).toHaveLength(1);
    expect(moon.icon.paths[0]).toContain('a384 128 0 1 0 768 0');
  });
});

describe('non-rendered containers', () => {
  it.each(['defs', 'clipPath', 'mask', 'symbol', 'marker', 'pattern'])(
    'excludes shapes inside <%s>',
    (tag) => {
      const svg = `<svg viewBox="0 0 24 24"><${tag}><rect width="24" height="24" fill="#fff"/></${tag}><path d="M1 1h2"/></svg>`;
      const result = parse(svg) as Icon;
      expect(result.paths).toEqual(['M1 1h2']);
      expect(result.attrs).toEqual([{}]);
    },
  );

  it('excludes nested shapes inside <defs><clipPath><g>', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><defs><clipPath id="c"><g><rect width="24" height="24" fill="#fff"/></g></clipPath></defs><path d="M1 1h2"/></svg>';
    const result = parse(svg) as Icon;
    expect(result.paths).toEqual(['M1 1h2']);
    expect(result.attrs).toEqual([{}]);
  });

  it('returns empty paths and attrs when no rendered shapes match', () => {
    const emptySvg = '<svg viewBox="0 0 24 24"></svg>';
    const excludedOnly =
      '<svg viewBox="0 0 24 24"><defs><rect width="24" height="24"/></defs></svg>';

    for (const svg of [emptySvg, excludedOnly]) {
      expect(parse(svg)).toEqual({
        width: 24,
        height: 24,
        viewBox: '0 0 24 24',
        paths: [],
        attrs: [],
        svgAttrs: {},
      });
      expect((parse(svg, { scale: 2 }) as Icon).paths).toEqual([]);
      expect(
        (parse(svg, { template: 'icomoon' }) as IcomoonIcon).icon.paths,
      ).toEqual([]);
    }
  });
});

describe('<g> inheritance and transforms', () => {
  it('inherits presentation attributes and converts stroke-width to number', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><g fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" fill-rule="evenodd" clip-rule="evenodd"><rect width="2" height="2"/></g></svg>';
    const result = parse(svg) as Icon;
    expect(result.attrs).toEqual([
      {
        fill: 'none',
        stroke: '#000',
        strokeWidth: 2,
        strokeLinecap: 'round',
        fillRule: 'evenodd',
        clipRule: 'evenodd',
      },
    ]);
  });

  it('does not inherit non-inheritable attributes like id, class, opacity, clip-path, or data-*', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><g id="grp" class="layer" opacity="0.5" clip-path="url(#c)" data-name="foo" vector-effect="non-scaling-stroke" stroke="#111"><path d="M0 0h2"/></g></svg>';
    const result = parse(svg) as Icon;
    expect(result.attrs).toEqual([{ stroke: '#111' }]);
  });

  it('applies outer -> inner -> leaf attribute override precedence', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><g stroke="#111" fill="#aaa" stroke-width="3"><g stroke="#222" stroke-width="2"><path d="M0 0h2" stroke="#333"/></g></g></svg>';
    const result = parse(svg) as Icon;
    expect(result.attrs).toEqual([
      {
        stroke: '#333',
        fill: '#aaa',
        strokeWidth: 2,
      },
    ]);
  });

  it('composes nested <g> and leaf transforms in outer-to-inner order', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><g transform="translate(10,20)" stroke="#000"><rect width="2" height="2"/></g></svg>';
    const plain = parse(svg) as Icon;
    expect(plain.paths).toEqual(['M 0 0, 0 2, 2 2, 2 0, 0 0']);
    expect(plain.attrs).toEqual([
      { stroke: '#000', transform: 'translate(10,20)' },
    ]);

    const scaledOne = parse(svg, { scale: 1 }) as Icon;
    expect(scaledOne.paths).toEqual(['M10 20L10 22 12 22 12 20 10 20']);
    expect(scaledOne.attrs).toEqual([{ stroke: '#000' }]);

    const nested =
      '<svg viewBox="0 0 24 24"><g transform="translate(1,2)"><g transform="scale(2)"><rect width="2" height="2" transform="translate(3,4)"/></g></g></svg>';
    const nestedPlain = parse(nested) as Icon;
    expect(nestedPlain.attrs[0].transform).toBe(
      'translate(1,2) scale(2) translate(3,4)',
    );
    const nestedScaled = parse(nested, { scale: 2 }) as Icon;
    // translate(1,2) * scale(2) * translate(3,4) maps (0,0)-(2,2) to (7,10)-(11,14), then * 2 => (14,20)-(22,28)
    expect(nestedScaled.paths).toEqual(['M14 20L14 28 22 28 22 20 14 20']);
    expect(nestedScaled.attrs).toEqual([{}]);
  });

  it('scales inherited stroke-width for both scale and icomoon options', () => {
    const svg =
      '<svg viewBox="0 0 24 24"><g stroke="#123" stroke-width="2"><path d="M0 0h2"/><path d="M2 2h2" stroke="#456"/></g></svg>';
    const scaled = parse(svg, { scale: 3 }) as Icon;
    expect(scaled.attrs).toEqual([
      { stroke: '#123', strokeWidth: 6 },
      { stroke: '#456', strokeWidth: 6 },
    ]);

    const moon = parse(svg, { template: 'icomoon' }) as IcomoonIcon;
    expect(moon.icon.attrs).toEqual([
      { stroke: '#123', strokeWidth: (2 * 1024) / 24 },
      { stroke: '#456', strokeWidth: (2 * 1024) / 24 },
    ]);
  });
});
