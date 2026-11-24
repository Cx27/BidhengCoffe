export function delay(ms: number): Promise<string> {
  return new Promise((resolve, reject) => {
    if (ms < 0) {
      reject("Waktu delay tidak valid!"); // Syarat .reject()
    } else {
      setTimeout(() => resolve("Delay Selesai"), ms); // Syarat .resolve()
    }
  });
}