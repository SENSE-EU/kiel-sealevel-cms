import type { Core, Modules } from "@strapi/strapi";
import { errors, parseType } from "@strapi/utils";

import { isStoredGlbFile } from "../utils/glb";
import { getRelationId } from "../utils/relations";

export function createSceneModelMiddleware(
  strapi: Core.Strapi,
): Modules.Documents.Middleware.Middleware {
  return async (context, next) => {
    if (context.uid === "api::scene.scene") {
      const { action, params } = context;
      if (action !== "create" && action !== "update" && action !== "clone") {
        return next();
      }

      const data = params.data;
      const existingScene =
        action === "update" || action === "clone"
          ? await strapi.documents("api::scene.scene").findOne({
              documentId: params.documentId,
              locale: params.locale,
              populate: ["model"],
            })
          : null;

      const fallbackScene =
        existingScene === null &&
        (action === "update" || action === "clone") &&
        params.locale !== undefined
          ? await strapi.documents("api::scene.scene").findOne({
              documentId: params.documentId,
              populate: ["model"],
            })
          : null;

      const currentScene = existingScene ?? fallbackScene;
      const hasActiveInput = data?.active !== undefined;
      const active = hasActiveInput
        ? parseType({ type: "boolean", value: data?.active })
        : (currentScene?.active ?? false);
      const hasModelInput = data?.model !== undefined;
      const model = hasModelInput ? data?.model : currentScene?.model;

      if (active && (model === undefined || model === null)) {
        const message = "Scene model is required when the scene is active";
        throw new errors.ValidationError(message, {
          errors: [{ path: ["model"], message, name: "ValidationError" }],
        });
      }

      const shouldValidateModel =
        model !== undefined &&
        model !== null &&
        (hasModelInput || (active && (action === "clone" || hasActiveInput)));

      if (!shouldValidateModel) {
        return next();
      }

      const id = getRelationId(model);
      const file =
        id !== null
          ? await strapi.db
              .query("plugin::upload.file")
              .findOne({ where: { id } })
          : null;

      const hasValidGlbContent =
        file !== null && (await isStoredGlbFile(strapi, file));

      if (
        file?.ext !== ".glb" ||
        file.mime !== "model/gltf-binary" ||
        !hasValidGlbContent
      ) {
        const message = "Scene model must be a valid GLB file";
        throw new errors.ValidationError(message, {
          errors: [{ path: ["model"], message, name: "ValidationError" }],
        });
      }
    }

    return next();
  };
}
