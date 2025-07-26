export const createMatrix = (row: number, column: number) => {
  return Array.from(({ length: row }), () => new Array(column).fill(0))
}

export const isDev = () => {
  return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev';
}