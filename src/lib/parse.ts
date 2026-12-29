import { parse as muninnParse } from 'muninn';

import { IcomoonIcon, Icon, RawIcon, SvgPathAttrs, Template } from './types';
import { icomoon } from './template/icomoon';
import circleToPath from './utils/circleToPath';
import ellipseToPath from './utils/ellipseToPath';
import lineToPath from './utils/lineToPath';
import rectToPath from './utils/rectToPath';
import polygonToPath from './utils/polygonToPath';
import keyToCamelCase from './utils/keyToCamelCase';
import parseViewBox from './utils/parseViewBox';
import scaleIcon from './utils/scaleIcon';
import { omit, pick } from './utils/object';

export interface ParseOptions {
  template?: Template;
  /**
   * `icomoon` template only. By default a `fill`/`stroke` shared by every
   * path is removed so the icon color can be set from outside. Set this to
   * `true` to keep the original colors.
   */
  preserveColors?: boolean;
  /**
   * Multiplies the icon's values (paths, width/height, viewBox and
   * strokeWidth) by the given ratio. Ignored by the `icomoon` template,
   * which always scales to a 1024 grid.
   */
  scale?: number;
}

// Attributes that need to be converted to numbers
const calcKeys = [
  'cx',
  'cy',
  'r',
  'x',
  'y',
  'width',
  'height',
  'x1',
  'y1',
  'x2',
  'y2',
  'rx',
  'ry',
];

const ignoredSvgAttrs = [
  'class',
  'height',
  'width',
  'viewBox',
  'xmlns',
  'xlink',
  'version',
  'preserveAspectRatio',
];

const nonRenderedContainers = new Set([
  'defs',
  'clippath',
  'mask',
  'symbol',
  'marker',
  'pattern',
]);

const inheritableGroupAttrs = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'stroke-width',
  'clip-rule',
  'color',
  'color-interpolation',
  'color-rendering',
  'paint-order',
  'shape-rendering',
  'visibility',
]);

export const parse = (
  svg: string,
  options?: ParseOptions,
): IcomoonIcon | Icon => {
  const getPaths = (el) => {
    const tagName = (el.get(0).tagName || '').toLowerCase();
    const ancestors = el.parents().toArray();

    if (
      ancestors.some((node) =>
        nonRenderedContainers.has((node.tagName || '').toLowerCase()),
      )
    ) {
      return {
        path: {
          selector: '@ $all',
          transform: () => null,
        },
      };
    }

    const groupAncestors: any[] = [];
    for (const node of ancestors) {
      const ancestorTag = (node.tagName || '').toLowerCase();
      if (ancestorTag === 'svg') break;
      if (ancestorTag === 'g') {
        groupAncestors.push(node);
      }
    }
    groupAncestors.reverse();

    return {
      path: {
        selector: '@ $all',
        transform: (value) => {
          const merged: Record<string, any> = {};
          const transforms: string[] = [];

          for (const group of groupAncestors) {
            const attribs = group.attribs || {};
            for (const [key, attrValue] of Object.entries(attribs)) {
              const lowerKey = key.toLowerCase();
              if (lowerKey === 'transform') {
                if (typeof attrValue === 'string' && attrValue.trim()) {
                  transforms.push(attrValue.trim());
                }
              } else if (inheritableGroupAttrs.has(lowerKey)) {
                merged[lowerKey] = attrValue;
              }
            }
          }

          Object.assign(merged, value);

          if (typeof value?.transform === 'string' && value.transform.trim()) {
            transforms.push(value.transform.trim());
          }
          if (transforms.length > 0) {
            merged.transform = transforms.join(' ');
          }

          const calcValue = Object.fromEntries(
            Object.entries(pick(merged, calcKeys)).map(([key, v]) => [
              key,
              Number(v),
            ]),
          ) as any;
          if (tagName === 'circle') {
            merged.d = circleToPath(calcValue);
          } else if (tagName === 'ellipse') {
            merged.d = ellipseToPath(calcValue);
          } else if (tagName === 'line') {
            merged.d = lineToPath(calcValue);
          } else if (tagName === 'polygon' || tagName === 'polyline') {
            merged.d = polygonToPath(merged.points);
          } else if (tagName === 'rect') {
            merged.d = rectToPath(calcValue);
          }

          if (merged['stroke-width']) {
            const strokeWidth = Number(merged['stroke-width']);
            if (Number.isFinite(strokeWidth)) {
              merged['stroke-width'] = strokeWidth;
            }
          }

          return keyToCamelCase(omit(merged, [...calcKeys, 'points']));
        },
      },
    };
  };

  // @ts-ignore [TODO]: Fix this
  const data: RawIcon = muninnParse(svg, {
    schema: {
      paths: {
        selector:
          'path, polygon, polyline, circle, ellipse, line, rect | array',
        schema: getPaths,
      },
      width: 'svg @ width | number',
      height: 'svg @ height | number',
      viewBox: 'svg @ viewBox',
      svgAttrs: {
        selector: 'svg @ $all',
        transform: (value) => ({
          ...omit(keyToCamelCase(value), ignoredSvgAttrs),
          ...(value['stroke-width']
            ? { strokeWidth: Number(value['stroke-width']) }
            : {}),
        }),
      },
    },
  });

  const icon: Icon = {
    width: data.width,
    height: data.height,
    paths: [],
    viewBox: data.viewBox,
    attrs: [],
    svgAttrs: data.svgAttrs || {},
  };

  if (data.viewBox) {
    const [, , width, height] = parseViewBox(data.viewBox);

    icon.width = data.width || width;
    icon.height = data.height || height;
  }

  const validPaths = (Array.isArray(data.paths) ? data.paths : []).filter(
    (entry): entry is { path: SvgPathAttrs } => entry?.path != null,
  );
  icon.paths = validPaths.map(({ path }) => path.d);
  icon.attrs = validPaths.map(({ path: { d, ...attr } }) => attr);

  const isIcomoon = options && options.template === 'icomoon';

  if (isIcomoon) {
    return icomoon(icon, { preserveColors: options?.preserveColors });
  }

  return options?.scale !== undefined ? scaleIcon(icon, options.scale) : icon;
};
