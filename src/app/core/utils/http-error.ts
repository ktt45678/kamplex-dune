// Resources wrap non-Error values in `cause`
export function isNotFoundError(error: unknown): boolean {
  const response = (error as { cause?: { status?: number }; status?: number } | undefined);
  const status = response?.cause?.status ?? response?.status;
  return status === 404 || status === 400;
}
