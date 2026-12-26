import { getSession } from "@/lib/auth/session";
import { detectImageType, MAX_UPLOAD_BYTES } from "@/lib/media";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in again." }, { status: 401 });
  if (session.role !== "ADMIN") {
    return Response.json({ error: "Only an administrator can upload photos." }, { status: 403 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 1024 * 1024) {
    return Response.json({ error: "Photo is larger than 5 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Upload could not be read." }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Choose a photo to upload." }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return Response.json({ error: "Photo is larger than 5 MB." }, { status: 413 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mimeType = detectImageType(bytes);
  if (!mimeType) {
    return Response.json({ error: "Use a JPEG, PNG or WebP photo." }, { status: 415 });
  }

  const filename =
    (file.name || "photo")
      .replace(/[\u0000-\u001f\\/]/g, "")
      .trim()
      .slice(0, 120) || "photo";
  try {
    const asset = await prisma.mediaAsset.create({
      data: { filename, mimeType, byteSize: bytes.byteLength, data: bytes },
      select: { id: true, filename: true },
    });
    return Response.json({ asset }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not store the photo. Try again." }, { status: 500 });
  }
}
