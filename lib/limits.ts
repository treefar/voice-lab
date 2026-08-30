/** Vercel Function 的請求／回應上限是 4.5 MB，預留 multipart 標頭空間。 */
export const MAX_VOICE_FILE_BYTES = 4_000_000;

export function isVoiceFileTooLarge(size: number): boolean {
  return size > MAX_VOICE_FILE_BYTES;
}
