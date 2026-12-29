type EllipseAttrs = {
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
};

const isValidRadius = (value?: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const ellipseToPath = ({ cx, cy, rx, ry }: EllipseAttrs) => {
  const _cx = typeof cx === 'number' && Number.isFinite(cx) ? cx : 0;
  const _cy = typeof cy === 'number' && Number.isFinite(cy) ? cy : 0;
  const _rx = isValidRadius(rx)
    ? rx
    : rx === undefined && isValidRadius(ry)
      ? ry
      : 0;
  const _ry = isValidRadius(ry)
    ? ry
    : ry === undefined && isValidRadius(rx)
      ? rx
      : 0;

  return `M ${_cx} ${_cy} m -${_rx}, 0a ${_rx} ${_ry} 0 1 0 ${
    _rx * 2
  } 0a ${_rx} ${_ry} 0 1 0 -${_rx * 2} 0`;
};

export default ellipseToPath;
