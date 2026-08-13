// نفس هوية التصميم بتاعة تطبيق الموبايل بالظبط (Clinical Ink)
export const colors = {
  bg: '#1B2A3D',
  surface: '#243851',
  surface2: '#2F4863',
  border: '#425C78',

  text: '#F7FAFC',
  textDim: '#B7C5D6',
  textFaint: '#8598AE',

  part1: '#E3BD6E',
  part1Dim: '#4A3E27',
  part2: '#4FCBB8',
  part2Dim: '#1E4139',

  success: '#5FCB9A',
  warning: '#E3BD6E',
  danger: '#E58079',

  white: '#FFFFFF',
};

export function partColor(part: 1 | 2) {
  return part === 1 ? colors.part1 : colors.part2;
}
export function partDimColor(part: 1 | 2) {
  return part === 1 ? colors.part1Dim : colors.part2Dim;
}
export function partLabel(part: 1 | 2) {
  return part === 1 ? 'الجزء الأول' : 'الجزء الثاني';
}
