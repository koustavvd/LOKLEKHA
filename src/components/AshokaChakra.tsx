interface AshokaChakraProps {
  className?: string;
  strokeWidth?: number;
  detailed?: boolean;
}

/** Exact 24-spoke Ashoka Chakra SVG (15° spacing). */
export function AshokaChakra({
  className = '',
  strokeWidth = 1.25,
  detailed = false,
}: AshokaChakraProps) {
  const spokes = Array.from({length: 24}, (_, i) => {
    const angle = ((i * 360) / 24 - 90) * (Math.PI / 180);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const perpX = -sin;
    const perpY = cos;
    const r0 = 2.5;
    const rMid = 5.4;
    const r1 = 8.95;
    const wMid = detailed ? 0.36 : 0.32;

    const p0x = (12 + cos * r0).toFixed(3);
    const p0y = (12 + sin * r0).toFixed(3);
    const p1x = (12 + cos * rMid + perpX * wMid).toFixed(3);
    const p1y = (12 + sin * rMid + perpY * wMid).toFixed(3);
    const p2x = (12 + cos * r1).toFixed(3);
    const p2y = (12 + sin * r1).toFixed(3);
    const p3x = (12 + cos * rMid - perpX * wMid).toFixed(3);
    const p3y = (12 + sin * rMid - perpY * wMid).toFixed(3);

    return (
      <polygon
        key={i}
        points={`${p0x},${p0y} ${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y}`}
        fill="currentColor"
      />
    );
  });

  const rimBeads = detailed
    ? Array.from({length: 24}, (_, i) => {
        const angle = (((i + 0.5) * 360) / 24 - 90) * (Math.PI / 180);
        return (
          <circle
            key={i}
            cx={(12 + Math.cos(angle) * 8.95).toFixed(3)}
            cy={(12 + Math.sin(angle) * 8.95).toFixed(3)}
            r="0.34"
            fill="currentColor"
          />
        );
      })
    : null;

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" data-spokes="24">
      <circle cx="12" cy="12" r="9.6" stroke="currentColor" strokeWidth={strokeWidth} />
      {detailed && (
        <circle
          cx="12"
          cy="12"
          r="10.45"
          stroke="currentColor"
          strokeWidth={strokeWidth * 0.28}
          opacity="0.45"
        />
      )}
      <circle cx="12" cy="12" r="2.25" fill="currentColor" />
      <circle cx="12" cy="12" r="1.15" stroke="currentColor" strokeWidth="0.35" opacity="0.4" />
      {spokes}
      {rimBeads}
    </svg>
  );
}
