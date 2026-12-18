import type { Core, Modules } from "@strapi/strapi";
import { errors } from "@strapi/utils";

import { CONTENT_CARD_BODY_MAX_LENGTH } from "../../packages/api-contracts/src/pages";
import { countRichTextCharacters } from "../../packages/api-contracts/src/rich-text";

const PAGE_UID = "api::page.page";
const CONTENT_CARD_UID = "pages.content-card";

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(value: UnknownRecord, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function componentId(value: UnknownRecord) {
  const id = value.id;
  return typeof id === "number" || typeof id === "string" ? String(id) : null;
}

function getContent(value: unknown): unknown {
  return isRecord(value) ? value.content : undefined;
}

function needsStoredContent(content: unknown) {
  if (content === undefined) {
    return true;
  }

  if (!Array.isArray(content)) {
    return false;
  }

  return content.some((component) => {
    if (!isRecord(component) || hasOwn(component, "body")) {
      return false;
    }

    return (
      component.__component === CONTENT_CARD_UID ||
      (component.__component === undefined && componentId(component) !== null)
    );
  });
}

function mergeStoredContent(content: unknown, storedContent: unknown) {
  if (content === undefined) {
    return storedContent;
  }

  if (!Array.isArray(content) || !Array.isArray(storedContent)) {
    return content;
  }

  const storedById = new Map<string, UnknownRecord>();
  for (const component of storedContent) {
    if (!isRecord(component)) {
      continue;
    }

    const id = componentId(component);
    if (id !== null) {
      storedById.set(id, component);
    }
  }

  return content.map((component) => {
    if (!isRecord(component)) {
      return component;
    }

    const id = componentId(component);
    const stored = id === null ? undefined : storedById.get(id);
    const componentUid = component.__component ?? stored?.__component;

    if (
      componentUid !== CONTENT_CARD_UID ||
      hasOwn(component, "body") ||
      !stored ||
      !hasOwn(stored, "body")
    ) {
      return component;
    }

    return {
      ...component,
      __component: componentUid,
      body: stored.body,
    };
  });
}

export function validatePageContentBodies(content: unknown) {
  if (!Array.isArray(content)) {
    return;
  }

  for (const [index, component] of content.entries()) {
    if (
      !isRecord(component) ||
      component.__component !== CONTENT_CARD_UID ||
      !hasOwn(component, "body")
    ) {
      continue;
    }

    if (
      countRichTextCharacters(component.body) <= CONTENT_CARD_BODY_MAX_LENGTH
    ) {
      continue;
    }

    const message = `Content card body must contain at most ${CONTENT_CARD_BODY_MAX_LENGTH} characters`;
    throw new errors.ValidationError(message, {
      errors: [
        {
          path: ["content", index, "body"],
          message,
          name: "ValidationError",
        },
      ],
    });
  }
}

async function findStoredPage(
  strapi: Core.Strapi,
  documentId: string,
  locale: string | undefined,
) {
  const documents = strapi.documents(PAGE_UID);
  const localeParams = locale === undefined ? {} : { locale };
  const draft = await documents.findOne({
    documentId,
    ...localeParams,
    status: "draft",
    populate: { content: true },
  });

  if (draft) {
    return draft;
  }

  return documents.findOne({
    documentId,
    ...localeParams,
    status: "published",
    populate: { content: true },
  });
}

async function findDraftPages(
  strapi: Core.Strapi,
  documentId: string,
  locale: string | string[] | undefined,
) {
  const localeParams = locale === undefined ? {} : { locale };
  return strapi.documents(PAGE_UID).findMany({
    ...localeParams,
    status: "draft",
    filters: { documentId },
    populate: { content: true },
  });
}

export function createPageContentMiddleware(
  strapi: Core.Strapi,
): Modules.Documents.Middleware.Middleware {
  return async (context, next) => {
    if (context.uid !== PAGE_UID) {
      return next();
    }

    const { action, params } = context;
    if (action === "create") {
      validatePageContentBodies(getContent(params.data));
      return next();
    }

    if (action === "update") {
      const content = getContent(params.data);
      if (!needsStoredContent(content)) {
        validatePageContentBodies(content);
        return next();
      }

      const stored = await findStoredPage(
        strapi,
        String(params.documentId),
        params.locale,
      );
      validatePageContentBodies(
        mergeStoredContent(content, getContent(stored)),
      );
      return next();
    }

    if (action === "clone") {
      const content = getContent(params.data);
      if (!needsStoredContent(content)) {
        validatePageContentBodies(content);
        return next();
      }

      const sources = await findDraftPages(
        strapi,
        String(params.documentId),
        params.locale,
      );
      for (const source of sources) {
        validatePageContentBodies(
          mergeStoredContent(content, getContent(source)),
        );
      }
      return next();
    }

    if (action === "publish") {
      const drafts = await findDraftPages(
        strapi,
        String(params.documentId),
        params.locale,
      );
      for (const draft of drafts) {
        validatePageContentBodies(getContent(draft));
      }
      return next();
    }

    return next();
  };
}
