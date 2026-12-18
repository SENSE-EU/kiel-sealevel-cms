import type { Data } from "@strapi/strapi";

type MediaDocument = Data.ContentType<"plugin::upload.file">;

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0;

const resolveMediaUrl = (url: unknown, baseUrl: string) =>
  typeof url === "string" && url.startsWith("/uploads/")
    ? `${baseUrl}${url}`
    : url;

const isPublicUrl = (value: unknown): value is string => {
  if (typeof value !== "string") {
    return false;
  }

  if (/^\/(?!\/)/.test(value)) {
    return true;
  }

  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

const mapVariants = (
  formats: unknown,
  originalWidth: number | undefined,
  baseUrl: string,
) => {
  if (!formats || typeof formats !== "object" || Array.isArray(formats)) {
    return [];
  }

  const widths = new Set<number>();

  return Object.values(formats)
    .flatMap((format) => {
      if (!format || typeof format !== "object" || Array.isArray(format)) {
        return [];
      }

      const { url, width } = format as Record<string, unknown>;
      const resolvedUrl = resolveMediaUrl(url, baseUrl);

      if (
        !isPublicUrl(resolvedUrl) ||
        !isPositiveInteger(width) ||
        (originalWidth !== undefined && width >= originalWidth) ||
        widths.has(width)
      ) {
        return [];
      }

      widths.add(width);
      return [{ url: resolvedUrl, width }];
    })
    .sort((left, right) => left.width - right.width);
};

export function mapMedia(
  media: MediaDocument | null | undefined,
  serverUrl: string,
  includeSize = false,
) {
  if (!media) {
    return null;
  }

  const baseUrl = serverUrl.replace(/\/+$/, "");
  const url = resolveMediaUrl(media.url, baseUrl);
  const width = isPositiveInteger(media.width) ? media.width : undefined;
  const height = isPositiveInteger(media.height) ? media.height : undefined;
  const variants = mapVariants(media.formats, width, baseUrl);

  return {
    url,
    alt: media.alternativeText ?? "",
    caption: media.caption ?? "",
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(variants.length > 0 ? { variants } : {}),
    ...(includeSize && typeof media.size === "number"
      ? { sizeBytes: Math.round(media.size * 1024) }
      : {}),
  };
}
