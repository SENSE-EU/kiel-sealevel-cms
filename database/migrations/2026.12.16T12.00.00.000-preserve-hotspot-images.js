"use strict";

const HOTSPOT_UID = "api::hotspot.hotspot";
const LOCALES = ["de", "en"];
const STORE_TABLE = "strapi_core_store_settings";
const STORE_KEY = "core_content-migrations_hotspot-images-v2-snapshot";
const HOTSPOT_TABLE = "hotspots";
const FILE_TABLE = "files";
const FILE_LINK_TABLES = ["files_related_morphs", "files_related_mph"];

module.exports = {
  async up(knex) {
    const requiredTables = [STORE_TABLE, HOTSPOT_TABLE, FILE_TABLE];
    const existingTables = await Promise.all(
      requiredTables.map((table) => knex.schema.hasTable(table)),
    );

    if (existingTables.some((exists) => !exists)) {
      return;
    }

    const existingSnapshot = await knex(STORE_TABLE)
      .select("id")
      .where({ key: STORE_KEY })
      .whereNull("environment")
      .whereNull("tag")
      .first();

    if (existingSnapshot) {
      return;
    }

    const existingFileLinkTables = (
      await Promise.all(
        FILE_LINK_TABLES.map(async (table) => ({
          table,
          exists: await knex.schema.hasTable(table),
        })),
      )
    ).filter(({ exists }) => exists);

    if (existingFileLinkTables.length !== 1) {
      throw new Error(
        `Expected exactly one Strapi upload relation table, found ${existingFileLinkTables.length}`,
      );
    }

    const fileLinkTable = existingFileLinkTables[0].table;

    const rows = await knex(`${fileLinkTable} as links`)
      .join(`${HOTSPOT_TABLE} as hotspots`, "links.related_id", "hotspots.id")
      .join(`${FILE_TABLE} as files`, "links.file_id", "files.id")
      .select({
        documentId: "hotspots.document_id",
        locale: "hotspots.locale",
        image: "files.id",
        caption: "files.caption",
        alternativeText: "files.alternative_text",
        order: "links.order",
      })
      .where("links.related_type", HOTSPOT_UID)
      .where("links.field", "image")
      .whereIn("hotspots.locale", LOCALES)
      .orderBy([
        { column: "hotspots.id", order: "asc" },
        { column: "links.order", order: "asc" },
        { column: "files.id", order: "asc" },
      ]);

    const galleries = [];
    const galleriesByLocale = new Map();

    for (const row of rows) {
      const key = `${row.documentId}:${row.locale}`;
      let gallery = galleriesByLocale.get(key);

      if (!gallery) {
        gallery = {
          documentId: row.documentId,
          locale: row.locale,
          images: [],
        };
        galleriesByLocale.set(key, gallery);
        galleries.push(gallery);
      }

      gallery.images.push({
        image: Number(row.image),
        caption: row.caption ?? "",
        alternativeText: row.alternativeText ?? "",
      });
    }

    const snapshot = { version: 1, galleries };

    await knex(STORE_TABLE).insert({
      key: STORE_KEY,
      value: JSON.stringify(snapshot),
      type: "object",
      environment: null,
      tag: null,
    });
  },

  async down() {},
};
