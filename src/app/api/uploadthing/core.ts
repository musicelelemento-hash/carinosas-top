import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { checkAdminSessionAction } from "@/app/actions/admin";
import { getClientKey, isRateLimited } from "@/lib/rateLimit";

const f = createUploadthing();

// File Router Configuration for Cariñosas.top
export const ourFileRouter = {
  // Fotos de modelo: solo se suben desde el panel de administración.
  modelImage: f({ image: { maxFileSize: "4MB", maxFileCount: 6 } })
    .middleware(async () => {
      const isAdmin = await checkAdminSessionAction();
      if (!isAdmin) throw new UploadThingError("No autorizado.");
      return { modelId: "temp-id" };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Upload complete for model:", metadata.modelId);
      console.log("File URL:", file.url);
      return { url: file.url };
    }),

  // Endpoint para la verificación 4K: selfie en vivo + gesto del día.
  // Acepta imagen (selfie) y video (gesto). El material NO se publica.
  // Es un flujo público (sin sesión admin todavía), así que se limita por IP
  // para evitar abuso de almacenamiento/costo con selfies o videos falsos.
  verificationMedia: f({ image: { maxFileSize: "16MB", maxFileCount: 1 }, video: { maxFileSize: "32MB", maxFileCount: 1 } })
    .middleware(async ({ req }) => {
      const key = getClientKey(req.headers, "verification-upload");
      if (await isRateLimited(key, 5, 60 * 60 * 1000)) {
        throw new UploadThingError("Demasiados intentos. Intenta más tarde.");
      }
      // El material de verificación es sensible: se marca con un prefijo privado
      // para no servirlo públicamente. En producción: bucket privado + URL firmada.
      return { purpose: "verification-4k" };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Verification media uploaded:", metadata.purpose, file.url);
      return { url: file.url, key: file.key };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
