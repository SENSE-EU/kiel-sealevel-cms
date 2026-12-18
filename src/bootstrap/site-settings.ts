import type { Core } from "@strapi/strapi";

import aboutDe from "./data/about.de.json";
import aboutEn from "./data/about.json";
import siteContent from "./data/site-settings.json";

const LOCALES = ["de", "en"] as const;
const PAGE_UID = "api::page.page";
const SCENE_UID = "api::scene.scene";
const SITE_UID = "api::site-setting.site-setting";
const SEED_VERSION = "site-settings-v3";
const SCENE_SLUG = "munitions";
const LEGACY_ABOUT_URL = "/about";
const ABOUT_CONTENT = { de: aboutDe, en: aboutEn };
const SCENE_BADGES = {
  de: [
    {
      type: "paragraph" as const,
      children: [{ type: "text" as const, text: "Etwa 12 m tief" }],
    },
  ],
  en: [
    {
      type: "paragraph" as const,
      children: [{ type: "text" as const, text: "About 12 m deep" }],
    },
  ],
};

type Locale = (typeof LOCALES)[number];
type SeedLink = { label: string; url?: string; page?: string };
type StoredLink = {
  id?: number;
  label?: string | null;
  url?: string | null;
  page?: { documentId?: string | null } | null;
};

function isMissing(value: string | null | undefined) {
  return !value || value.trim().length === 0;
}

function normalizeLabel(label: string | null | undefined) {
  return label?.trim().toLowerCase() ?? "";
}

function mergeMissingLinks(
  existing: StoredLink[] | null | undefined,
  seeded: SeedLink[],
) {
  const seedsByLabel = new Map(
    seeded.map((link) => [normalizeLabel(link.label), link]),
  );
  const labels = new Set<string>();
  let changed = false;
  const links = (existing ?? []).map((link) => {
    const label = normalizeLabel(link.label);
    const matchingSeed = seedsByLabel.get(label);
    labels.add(label);
    const serialized = {
      ...(link.id ? { id: link.id } : {}),
      label: link.label ?? "",
      ...(link.url ? { url: link.url } : {}),
      ...(link.page?.documentId ? { page: link.page.documentId } : {}),
    };

    if (
      matchingSeed?.page &&
      !link.page?.documentId &&
      link.url?.trim() === LEGACY_ABOUT_URL
    ) {
      changed = true;
      return {
        ...(link.id ? { id: link.id } : {}),
        label: link.label ?? "",
        page: matchingSeed.page,
        url: null,
      };
    }

    if (matchingSeed && !link.url?.trim() && !link.page?.documentId) {
      changed = true;
      return {
        ...serialized,
        ...(matchingSeed.page ? { page: matchingSeed.page } : {}),
        ...(matchingSeed.url ? { url: matchingSeed.url } : {}),
      };
    }

    return serialized;
  });

  for (const link of seeded) {
    if (!labels.has(normalizeLabel(link.label))) {
      links.push(link);
      changed = true;
    }
  }

  return changed ? links : null;
}

function hasMeaningfulBlocks(value: unknown) {
  if (!Array.isArray(value)) {
    return false;
  }

  return value.some((block) => {
    if (!block || typeof block !== "object") {
      return false;
    }

    if (!("type" in block) || block.type !== "paragraph") {
      return true;
    }

    if (!("children" in block)) {
      return false;
    }

    const children = block.children;
    if (!Array.isArray(children)) {
      return true;
    }

    return children.some((child) => {
      if (!child || typeof child !== "object" || !("text" in child)) {
        return true;
      }

      return typeof child.text === "string" && child.text.trim().length > 0;
    });
  });
}

async function seedSettings(
  strapi: Core.Strapi,
  aboutPageDocumentIds: Map<Locale, string>,
) {
  const documents = strapi.documents(SITE_UID);
  type SiteDocument = NonNullable<
    Awaited<ReturnType<typeof documents.findFirst>>
  > & {
    navigation?: StoredLink[] | null;
    footerLinks?: StoredLink[] | null;
  };
  const existingByLocale = new Map<Locale, SiteDocument | null>();
  const draftLocales = new Set<Locale>();
  let documentId: string | undefined;

  for (const locale of LOCALES) {
    const [draftResult, publishedResult] = await Promise.all([
      documents.findFirst({
        locale,
        status: "draft",
        populate: {
          navigation: {
            populate: { page: { fields: ["documentId"] } },
          },
          footerLinks: {
            populate: { page: { fields: ["documentId"] } },
          },
        },
      }),
      documents.findFirst({
        locale,
        status: "published",
        populate: {
          navigation: {
            populate: { page: { fields: ["documentId"] } },
          },
          footerLinks: {
            populate: { page: { fields: ["documentId"] } },
          },
        },
      }),
    ]);
    const draft = draftResult as SiteDocument | null;
    const published = publishedResult as SiteDocument | null;
    const existing = draft ?? published;
    existingByLocale.set(locale, existing);

    if (draft) {
      draftLocales.add(locale);
    }

    if (existing?.documentId) {
      documentId ??= existing.documentId;
    }
  }

  for (const locale of LOCALES) {
    const existing = existingByLocale.get(locale);
    const aboutPageDocumentId = aboutPageDocumentIds.get(locale);

    if (!aboutPageDocumentId) {
      throw new Error(`About page ${locale} is missing after seeding`);
    }

    const seeded = {
      ...structuredClone(siteContent[locale]),
      navigation: siteContent[locale].navigation.map((link) => ({
        ...link,
        page: aboutPageDocumentId,
      })),
    };

    if (!documentId) {
      const created = await documents.create({
        locale,
        status: "published",
        data: structuredClone(seeded),
      });
      documentId = created.documentId;
      continue;
    }

    if (!existing) {
      await documents.update({
        documentId,
        locale,
        status: "published",
        data: structuredClone(seeded),
      });
      continue;
    }

    const navigation = mergeMissingLinks(
      existing.navigation,
      seeded.navigation,
    );
    const footerLinks = mergeMissingLinks(
      existing.footerLinks,
      seeded.footerLinks,
    );
    const data = {
      ...(isMissing(existing.landingTitle)
        ? { landingTitle: seeded.landingTitle }
        : {}),
      ...(isMissing(existing.landingDescription)
        ? { landingDescription: seeded.landingDescription }
        : {}),
      ...(navigation ? { navigation } : {}),
      ...(footerLinks ? { footerLinks } : {}),
    };

    if (Object.keys(data).length > 0) {
      if (!draftLocales.has(locale)) {
        await documents.discardDraft({
          documentId: existing.documentId,
          locale,
        });
      }

      await documents.update({
        documentId: existing.documentId,
        locale,
        ...(!draftLocales.has(locale) ? { status: "published" as const } : {}),
        data,
      });

      if (draftLocales.has(locale)) {
        strapi.log.info(
          `Site settings ${locale} draft seeded; publish it to make the changes public`,
        );
      }
    }
  }
}

async function seedAboutPage(strapi: Core.Strapi) {
  const documents = strapi.documents(PAGE_UID);
  type PageData = NonNullable<Parameters<typeof documents.create>[0]["data"]>;
  type PageDocument = NonNullable<
    Awaited<ReturnType<typeof documents.findFirst>>
  > & { content?: unknown[] | null };
  const existingByLocale = new Map<Locale, PageDocument | null>();
  const documentIdsByLocale = new Map<Locale, string>();
  const draftLocales = new Set<Locale>();
  let documentId: string | undefined;

  for (const locale of LOCALES) {
    const [draftResult, publishedResult] = await Promise.all([
      documents.findFirst({
        locale,
        status: "draft",
        filters: { slug: aboutEn.slug },
        populate: { content: true },
      }),
      documents.findFirst({
        locale,
        status: "published",
        filters: { slug: aboutEn.slug },
        populate: { content: true },
      }),
    ]);
    const draft = draftResult as PageDocument | null;
    const published = publishedResult as PageDocument | null;
    const existing = draft ?? published;
    existingByLocale.set(locale, existing);

    if (draft) {
      draftLocales.add(locale);
    }

    if (existing?.documentId) {
      documentId ??= existing.documentId;
      documentIdsByLocale.set(locale, existing.documentId);
    }
  }

  for (const locale of LOCALES) {
    const existing = existingByLocale.get(locale);
    const seeded = ABOUT_CONTENT[locale] as PageData;

    if (!documentId) {
      const created = await documents.create({
        locale,
        status: "published",
        data: structuredClone(seeded),
      });
      documentId = created.documentId;
      documentIdsByLocale.set(locale, created.documentId);
      continue;
    }

    if (!existing) {
      await documents.update({
        documentId,
        locale,
        status: "published",
        data: structuredClone(seeded),
      });
      documentIdsByLocale.set(locale, documentId);
      continue;
    }

    const data: Partial<PageData> = {
      ...(isMissing(existing.title) ? { title: seeded.title } : {}),
      ...(!existing.content?.length
        ? { content: structuredClone(seeded.content) }
        : {}),
    };

    if (Object.keys(data).length > 0) {
      if (!draftLocales.has(locale)) {
        await documents.discardDraft({
          documentId: existing.documentId,
          locale,
        });
      }

      await documents.update({
        documentId: existing.documentId,
        locale,
        ...(!draftLocales.has(locale) ? { status: "published" as const } : {}),
        data,
      });

      if (draftLocales.has(locale)) {
        strapi.log.info(
          `About page ${locale} draft seeded; publish it to make the changes public`,
        );
      }
    }
  }

  return documentIdsByLocale;
}

async function seedSceneBadge(strapi: Core.Strapi) {
  const documents = strapi.documents(SCENE_UID);
  const scenes = await Promise.all(
    LOCALES.map((locale) =>
      documents.findFirst({ locale, filters: { slug: SCENE_SLUG } }),
    ),
  );

  if (scenes.some((scene) => !scene)) {
    strapi.log.warn(
      `Site settings seed pending: scene "${SCENE_SLUG}" is missing`,
    );
    return false;
  }

  for (const [index, scene] of scenes.entries()) {
    if (hasMeaningfulBlocks(scene?.badge)) {
      continue;
    }

    await documents.update({
      documentId: scene!.documentId,
      locale: LOCALES[index],
      data: { badge: structuredClone(SCENE_BADGES[LOCALES[index]]) },
    });
  }

  return true;
}

export async function seedSiteSettingsOnce(strapi: Core.Strapi) {
  const store = strapi.store({ type: "core", name: "site-settings-seed" });

  if ((await store.get({ key: SEED_VERSION })) === true) {
    return;
  }

  const aboutPageDocumentIds = await seedAboutPage(strapi);
  await seedSettings(strapi, aboutPageDocumentIds);

  if (!(await seedSceneBadge(strapi))) {
    return;
  }

  await store.set({ key: SEED_VERSION, value: true });
  strapi.log.info("Site settings seed complete");
}
