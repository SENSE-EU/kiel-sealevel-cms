import type {
  SceneDetailDocument,
  SceneSummaryDocument,
} from "../services/scenes";
import { mapMedia } from "./media";

export function mapSceneSummary(
  scene: SceneSummaryDocument,
  serverUrl: string,
) {
  return {
    id: scene.documentId,
    slug: scene.slug,
    title: scene.title,
    teaser: scene.teaser ?? "",
    active: scene.active ?? false,
    cardImage: mapMedia(scene.cardImage, serverUrl),
  };
}

export function mapSceneDetail(scene: SceneDetailDocument, serverUrl: string) {
  return {
    ...mapSceneSummary(scene, serverUrl),
    badge: scene.badge ?? "",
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
        const images = (hotspot.images ?? []).flatMap((item) => {
          const image = mapMedia(item.image, serverUrl);

          return image
            ? [
                {
                  ...image,
                  alt: item.alternativeText ?? "",
                  caption: item.caption ?? "",
                },
              ]
            : [];
        });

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
