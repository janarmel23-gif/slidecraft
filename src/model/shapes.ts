import type { ShapeKind } from './types';

/**
 * Shape outlines as SVG paths in a 100×100 box. Rendered with preserveAspectRatio="none"
 * so each shape stretches to its element's width and height.
 */
export const SHAPE_PATHS: Record<ShapeKind, string> = {
  rect: 'M0 0H100V100H0Z',
  roundRect:
    'M12 0H88A12 12 0 0 1 100 12V88A12 12 0 0 1 88 100H12A12 12 0 0 1 0 88V12A12 12 0 0 1 12 0Z',
  ellipse: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z',
  triangle: 'M50 0L100 100H0Z',
  rightTriangle: 'M0 0L100 100H0Z',
  diamond: 'M50 0L100 50L50 100L0 50Z',
  pentagon: 'M50 0L100 38L81 100H19L0 38Z',
  hexagon: 'M25 0H75L100 50L75 100H25L0 50Z',
  star5: 'M50 0L61.8 35.4H99L68.9 57.3L80.4 92.7L50 70.8L19.6 92.7L31.1 57.3L1 35.4H38.2Z',
  arrowRight: 'M0 30H60V0L100 50L60 100V70H0Z',
  arrowLeft: 'M100 30H40V0L0 50L40 100V70H100Z',
  chevron: 'M0 0H70L100 50L70 100H0L30 50Z',
  parallelogram: 'M25 0H100L75 100H0Z',
  heart:
    'M50 95C20 72 0 55 0 30C0 12 13 0 28 0C38 0 46 6 50 14C54 6 62 0 72 0C87 0 100 12 100 30C100 55 80 72 50 95Z',
  callout: 'M8 0H92A8 8 0 0 1 100 8V64A8 8 0 0 1 92 72H40L20 100L24 72H8A8 8 0 0 1 0 64V8A8 8 0 0 1 8 0Z',
  cloud:
    'M26 90C11 90 0 79 0 66C0 54 9 45 20 43C20 25 34 12 51 12C64 12 75 20 80 31C91 32 100 42 100 54C100 66 91 76 79 77C77 85 70 90 62 90Z',
};

export const SHAPE_KINDS = Object.keys(SHAPE_PATHS) as ShapeKind[];
