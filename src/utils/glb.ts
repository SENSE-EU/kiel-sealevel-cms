import { open } from "node:fs/promises";
import path from "node:path";

import type { Core, Data } from "@strapi/strapi";

const HEADER_SIZE = 20;
const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK_TYPE = 0x4e4f534a;
const AZURE_UPLOAD_PROVIDER = "strapi-provider-upload-azure-storage";

type UploadFile = Data.ContentType<"plugin::upload.file">;

function isGlbHeader(header: Buffer, size: number) {
  if (header.length !== HEADER_SIZE || size < HEADER_SIZE) {
    return false;
  }

  const firstChunkLength = header.readUInt32LE(12);
  return (
    header.readUInt32LE(0) === GLB_MAGIC &&
    header.readUInt32LE(4) === 2 &&
    header.readUInt32LE(8) === size &&
    firstChunkLength > 0 &&
    firstChunkLength <= size - HEADER_SIZE &&
    header.readUInt32LE(16) === JSON_CHUNK_TYPE
  );
}

export async function isGlbFile(filePath: string): Promise<boolean> {
  let file;

  try {
    file = await open(filePath, "r");
    const { size } = await file.stat();
    if (size < HEADER_SIZE) {
      return false;
    }

    const header = Buffer.alloc(HEADER_SIZE);
    const { bytesRead } = await file.read(header, 0, HEADER_SIZE, 0);
    if (bytesRead !== HEADER_SIZE) {
      return false;
    }

    return isGlbHeader(header, size);
  } catch {
    return false;
  } finally {
    if (file) {
      await file.close().catch(() => undefined);
    }
  }
}

function getObjectSize(contentRange: string | null) {
  const match = contentRange?.match(/^bytes 0-19\/(\d+)$/);
  if (!match) {
    return null;
  }

  const size = Number(match[1]);
  return Number.isSafeInteger(size) ? size : null;
}

async function isAzureGlbFile(file: UploadFile) {
  if (typeof file.hash !== "string" || typeof file.ext !== "string") {
    return false;
  }

  const endpoint = process.env.UPLOAD_AZURE_ENDPOINT;
  const container = process.env.UPLOAD_AZURE_CONTAINER;
  const defaultPath = process.env.UPLOAD_AZURE_PATH;
  if (!endpoint || !container || defaultPath === undefined) {
    return false;
  }

  try {
    const encodedPath = defaultPath
      .split("/")
      .filter(Boolean)
      .map(encodeURIComponent)
      .join("/");
    const fileName = `${encodeURIComponent(file.hash)}${encodeURIComponent(file.ext)}`;
    const blobPath = encodedPath ? `${encodedPath}/${fileName}` : fileName;
    const objectUrl = new URL(
      `${encodeURIComponent(container)}/${blobPath}`,
      `${endpoint.replace(/\/+$/, "")}/`,
    );
    const response = await fetch(objectUrl, {
      headers: { Range: `bytes=0-${HEADER_SIZE - 1}` },
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    const size = getObjectSize(response.headers.get("content-range"));
    if (response.status !== 206 || size === null) {
      await response.body?.cancel();
      return false;
    }

    const header = Buffer.from(await response.arrayBuffer());
    return isGlbHeader(header, size);
  } catch {
    return false;
  }
}

export async function isStoredGlbFile(strapi: Core.Strapi, file: UploadFile) {
  if (file.provider === AZURE_UPLOAD_PROVIDER) {
    return isAzureGlbFile(file);
  }

  if (file.provider !== "local") {
    return false;
  }

  if (typeof file.hash !== "string" || typeof file.ext !== "string") {
    return false;
  }

  const uploadsDirectory = path.resolve(strapi.dirs.static.public, "uploads");
  const filePath = path.resolve(uploadsDirectory, `${file.hash}${file.ext}`);
  return (
    path.dirname(filePath) === uploadsDirectory && (await isGlbFile(filePath))
  );
}
