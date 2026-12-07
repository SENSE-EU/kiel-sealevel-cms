import type { Data } from "@strapi/strapi";
import type {
  SceneDetailDocument,
  SceneSummaryDocument,
} from "../services/scenes";

type MediaDocument = Data.ContentType<"plugin::upload.file">;

function mapMedia(
  media: MediaDocument | null | undefined,
  serverUrl: string,
  includeSize = false,
) {
  if (!media) {
    return null;
  }

  const baseUrl = serverUrl.replace(/\/+$/, "");
  const absolute = <T extends string | null | undefined>(path: T) =>
    path?.startsWith("/uploads/") ? `${baseUrl}${path}` : path;

  return {
    url: absolute(media.url),
    alt: media.alternativeText ?? "",
    caption: media.caption ?? "",
    ...(includeSize && typeof media.size === "number"
      ? { sizeBytes: Math.round(media.size * 1024) }
      : {}),
    ...imageSizes(media, absolute),
  };
}

type Format = { url?: string; width?: number; size?: number };

/**
 * The original's pixel size and the smaller copies Strapi made on upload (thumbnail, small, medium, large),
 * so the frontend can let the browser pick one. A copy that is no smaller in bytes than the original (a flat
 * PNG re-encoded can grow) is left out.
 */
function imageSizes(media: MediaDocument, absolute: (path: string) => string) {
  if (!media.mime?.startsWith("image/")) return {};
  const width = positiveInt(media.width);
  const height = positiveInt(media.height);
  const formats = Object.values(
    (media.formats ?? {}) as Record<string, Format>,
  );
  const variants = formats
    .filter(
      (format): format is Format & { url: string; width: number } =>
        typeof format.url === "string" &&
        positiveInt(format.width) !== undefined &&
        (width === undefined || format.width! < width) &&
        (typeof format.size !== "number" ||
          typeof media.size !== "number" ||
          format.size < media.size),
    )
    .map((format) => ({ url: absolute(format.url), width: format.width }))
    .sort((left, right) => left.width - right.width);

  return {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(variants.length > 0 ? { variants } : {}),
  };
}

function positiveInt(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

export function mapSceneSummary(
  scene: SceneSummaryDocument,
  serverUrl: string,
) {
  return {
    id: scene.documentId,
    slug: scene.slug,
    title: scene.title,
    teaser: scene.teaser ?? "",
    cardImage: mapMedia(scene.cardImage, serverUrl),
  };
}

export function mapSceneDetail(scene: SceneDetailDocument, serverUrl: string) {
  return {
    ...mapSceneSummary(scene, serverUrl),
    model: mapMedia(scene.model, serverUrl, true),
    startViewpointId: scene.startViewpoint?.documentId ?? null,
    credits: scene.credits ?? "",
    viewpoints: [...(scene.viewpoints ?? [])]
      .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
      .map((viewpoint) => ({
        id: viewpoint.documentId,
        name: viewpoint.name,
        label: viewpoint.label,
        anchor: viewpoint.anchor,
        order: viewpoint.order,
      })),
    hotspots: [...(scene.hotspots ?? [])]
      .sort((left, right) => (left.order ?? 0) - (right.order ?? 0))
      .map((hotspot) => {
        const images = (hotspot.image ?? []).map((image) =>
          mapMedia(image, serverUrl),
        );

        return {
          id: hotspot.documentId,
          title: hotspot.title,
          body: hotspot.body ?? "",
          images,
          image: images[0] ?? null,
          video: mapMedia(hotspot.video, serverUrl),
          anchor: hotspot.anchor,
          order: hotspot.order,
        };
      }),
  };
}
