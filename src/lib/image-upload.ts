import { callBackendApi } from "@/lib/api-client";

/**
 * Auto-compress + auto-enhance a customer logo/design on canvas,
 * then upload it to Object Storage so PostgreSQL only stores the short URL.
 */
export async function optimizeAndUploadImage(file: File, maxDim = 1200): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read image"));
      img.src = objectUrl;
    });

    const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(source.width * scale));
    canvas.height = Math.max(1, Math.round(source.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.filter = "contrast(1.04) saturate(1.05)";
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    const webp = canvas.toDataURL("image/webp", 0.84);
    const dataUrl = webp.startsWith("data:image/webp")
      ? webp
      : canvas.toDataURL("image/jpeg", 0.84);

    const uploaded = await callBackendApi<{ fileUrl: string }>("storage.uploadBase64", {
      dataUrl,
      fileName: file.name,
      type: "logo",
    });

    if (!uploaded?.fileUrl) {
      throw new Error("Image upload did not return a URL");
    }
    return uploaded.fileUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
export async function uploadRosterFile(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read roster file"));
    reader.readAsDataURL(file);
  });

  const uploaded = await callBackendApi<{ fileUrl: string }>("storage.uploadBase64", {
    dataUrl,
    fileName: file.name,
    type: "roster",
  });

  if (!uploaded?.fileUrl) {
    throw new Error("Roster upload did not return a URL");
  }
  return uploaded.fileUrl;
}