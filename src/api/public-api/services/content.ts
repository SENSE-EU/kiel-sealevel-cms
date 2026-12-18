import type { Core } from "@strapi/strapi";
import type { Locale } from "../../../../packages/api-contracts/src";

const PAGE_UID = "api::page.page";
const SITE_UID = "api::site-setting.site-setting";

export const createContentService = (strapi: Core.Strapi) => ({
  site(locale: Locale) {
    return strapi.documents(SITE_UID).findFirst({
      fields: ["landingTitle", "landingDescription"],
      locale,
      status: "published",
      populate: {
        landingBackground: {
          fields: [
            "url",
            "alternativeText",
            "caption",
            "width",
            "height",
            "formats",
          ],
        },
        navigation: {
          fields: ["label", "url"],
          populate: {
            page: {
              fields: ["documentId"],
            },
          },
        },
        footerLinks: {
          fields: ["label", "url"],
          populate: {
            page: {
              fields: ["documentId"],
            },
          },
        },
      },
    });
  },

  page(slug: string, locale: Locale) {
    return strapi.documents(PAGE_UID).findFirst({
      fields: ["documentId", "title", "slug"],
      filters: { slug },
      locale,
      status: "published",
      populate: {
        content: {
          on: {
            "pages.content-card": {
              fields: ["heading", "body", "fullWidth"],
              populate: {
                link: {
                  fields: ["label", "url"],
                  populate: {
                    page: {
                      fields: ["documentId"],
                    },
                  },
                },
              },
            },
            "pages.partners": {
              fields: ["heading"],
              populate: {
                partners: {
                  fields: ["name", "alternativeText", "description", "url"],
                  populate: {
                    logo: {
                      fields: [
                        "url",
                        "alternativeText",
                        "caption",
                        "width",
                        "height",
                        "formats",
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  },

  publishedPage(documentId: string, locale: Locale) {
    return strapi.documents(PAGE_UID).findOne({
      documentId,
      fields: ["slug"],
      locale,
      status: "published",
    });
  },
});

type ContentService = ReturnType<typeof createContentService>;

export type SiteDocument = NonNullable<
  Awaited<ReturnType<ContentService["site"]>>
>;

export type PageDocument = NonNullable<
  Awaited<ReturnType<ContentService["page"]>>
>;

export type PublishedPageLookup = ContentService["publishedPage"];

export default ({ strapi }: { strapi: Core.Strapi }) =>
  createContentService(strapi);
