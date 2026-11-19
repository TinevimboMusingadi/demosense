/* Original decorations in red, white and blue: chunky outlined shapes, stars and stripes,
   used sparingly on hero banners and empty states. */

type Props = { className?: string };

const STAR = "M0 -10 L2.9 -4 L9.5 -3.1 L4.7 1.5 L5.9 8.1 L0 5 L-5.9 8.1 L-4.7 1.5 L-9.5 -3.1 L-2.9 -4 Z";

function Star({ x, y, size = 1, fill }: { x: number; y: number; size?: number; fill: string }) {
  return <path d={STAR} transform={`translate(${x} ${y}) scale(${size})`} fill={fill} />;
}

