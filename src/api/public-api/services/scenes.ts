import type { Core } from "@strapi/strapi";
import type { Locale } from "../../../../packages/api-contracts/src";

const sceneUid = "api::scene.scene";

// What an image needs on a card: its text, and its size and smaller copies for `srcset`.
const IMAGE_FIELDS = [
  "url",
  "alternativeText",
  "caption",
  "mime",
  "size",
  "width",
  "height",
  "formats",
] as const;

export const createScenesService = (strapi: Core.Strapi) => ({
  list(locale: Locale) {
    return strapi.documents(sceneUid).findMany({
      fields: ["documentId", "slug", "title", "teaser"],
      locale,
      sort: ["slug:asc"],
      status: "published",
      populate: {
        cardImage: {
          fields: [...IMAGE_FIELDS],
        },
      },
    });
  },

  detail(slug: string, locale: Locale) {
    return strapi.documents(sceneUid).findFirst({
      fields: ["documentId", "slug", "title", "teaser", "credits"],
      filters: { slug },
      locale,
      status: "published",
      populate: {
        cardImage: {
          fields: [...IMAGE_FIELDS],
        },
        model: {
          fields: ["url", "size"],
        },
        startViewpoint: {
          fields: ["documentId"],
        },
        viewpoints: {
          fields: ["documentId", "name", "label", "anchor", "order"],
        },
        hotspots: {
          fields: ["documentId", "title", "body", "anchor", "order"],
          populate: {
            image: {
              fields: [...IMAGE_FIELDS],
            },
            video: {
              fields: ["url"],
            },
          },
        },
      },
    });
  },
});

type ScenesService = ReturnType<typeof createScenesService>;

export type SceneSummaryDocument = Awaited<
  ReturnType<ScenesService["list"]>
>[number];

export type SceneDetailDocument = NonNullable<
  Awaited<ReturnType<ScenesService["detail"]>>
>;

export default ({ strapi }: { strapi: Core.Strapi }) =>
  createScenesService(strapi);
