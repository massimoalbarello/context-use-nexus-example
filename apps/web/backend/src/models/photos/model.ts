export const PHOTO_LIMIT = 250;
export const MEBIBYTE = 1_048_576;
export const MAX_PHOTO_BYTES = 10 * MEBIBYTE;
export type Photo = { id: string; date: string };
export type Actor = { userId: string };
export type Upload = {
  ownerId: string;
  photo: Photo;
  bytes: Uint8Array<ArrayBuffer>;
  contentHash: string;
  preview: Blob;
  mediaType: string;
  extension: string;
};
