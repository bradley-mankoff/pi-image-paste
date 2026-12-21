let _napiImage: typeof import("@napi-rs/image") | null | undefined;

export async function getNapiImage(): Promise<typeof import("@napi-rs/image") | null> {
  if (_napiImage !== undefined) return _napiImage;
  try {
    _napiImage = await import("@napi-rs/image");
  } catch {
    _napiImage = null;
  }
  return _napiImage;
}
