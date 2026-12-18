import type { Core } from "@strapi/strapi";
import {
  ApiErrorSchema,
  PageParamsSchema,
  PageResponseSchema,
  SiteQuerySchema,
  SiteResponseSchema,
} from "../../../../packages/api-contracts/src";
import { mapPage, mapSiteSettings } from "../mappers/content";
import { createContentService } from "../services/content";

export default ({ strapi }: { strapi: Core.Strapi }): Core.Controller => {
  const service = createContentService(strapi);
  const serverUrl = strapi.config.get<string>("server.url", "");

  return {
    async site(ctx) {
      const query = SiteQuerySchema.safeParse(ctx.query);
      if (!query.success) {
        ctx.status = 400;
        ctx.body = ApiErrorSchema.parse({
          error: { code: "INVALID_REQUEST", message: "Invalid request" },
        });
        return;
      }

      try {
        const site = await service.site(query.data.locale);
        if (!site) {
          ctx.status = 404;
          ctx.body = ApiErrorSchema.parse({
            error: { code: "NOT_FOUND", message: "Site settings not found" },
          });
          return;
        }

        ctx.body = SiteResponseSchema.parse({
          data: await mapSiteSettings(
            site,
            query.data.locale,
            service.publishedPage,
            serverUrl,
          ),
        });
      } catch (error) {
        strapi.log.error({
          message: "[public.content.site] Failed to load site settings",
          locale: query.data.locale,
          error,
          ...(error instanceof Error ? { stack: error.stack } : {}),
        });
        ctx.status = 500;
        ctx.body = ApiErrorSchema.parse({
          error: { code: "INTERNAL_ERROR", message: "Internal server error" },
        });
      }
    },

    async page(ctx) {
      const query = SiteQuerySchema.safeParse(ctx.query);
      const params = PageParamsSchema.safeParse(ctx.params);
      if (!query.success || !params.success) {
        ctx.status = 400;
        ctx.body = ApiErrorSchema.parse({
          error: { code: "INVALID_REQUEST", message: "Invalid request" },
        });
        return;
      }

      try {
        const page = await service.page(params.data.slug, query.data.locale);
        if (!page) {
          ctx.status = 404;
          ctx.body = ApiErrorSchema.parse({
            error: { code: "NOT_FOUND", message: "Page not found" },
          });
          return;
        }

        ctx.body = PageResponseSchema.parse({
          data: await mapPage(
            page,
            query.data.locale,
            service.publishedPage,
            serverUrl,
          ),
        });
      } catch (error) {
        strapi.log.error({
          message: "[public.content.page] Failed to load public page",
          slug: params.data.slug,
          locale: query.data.locale,
          error,
          ...(error instanceof Error ? { stack: error.stack } : {}),
        });
        ctx.status = 500;
        ctx.body = ApiErrorSchema.parse({
          error: { code: "INTERNAL_ERROR", message: "Internal server error" },
        });
      }
    },
  };
};
