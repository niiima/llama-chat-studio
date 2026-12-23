// The longest side. Enough to read a full page of text in a photo.
const MAX_SIDE = 1280;

/*
 * Browser only. Makes a JPEG that is small enough to save in a chat
 * and that llama.cpp can read, whatever the browser could open. This
 * also leaves out what a photo says about its place and camera.
 */
export async function shrinkImage(blob) {
  const image = await createImageBitmap(blob);

  try {
    const scale = Math.min(
      1,
      MAX_SIDE / Math.max(image.width, image.height)
    );

    const canvas = document.createElement("canvas");

    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));

    const context = canvas.getContext("2d");

    // JPEG has no transparency, which would become black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return {
      data: canvas.toDataURL("image/jpeg", 0.85),
      // One token for 32x32 pixels, as in Qwen. Gemma 4 uses about half.
      tokens: Math.ceil((canvas.width * canvas.height) / 1024),
    };
  } finally {
    image.close();
  }
}
