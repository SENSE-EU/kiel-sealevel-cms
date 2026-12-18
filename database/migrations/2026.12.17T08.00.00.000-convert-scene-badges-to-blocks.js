"use strict";

const SCENE_TABLE = "scenes";
const BADGE_COLUMN = "badge";

module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable(SCENE_TABLE))) {
      return;
    }

    if (!(await knex.schema.hasColumn(SCENE_TABLE, BADGE_COLUMN))) {
      return;
    }

    const client = knex.client.config.client;
    if (!["pg", "postgres", "postgresql"].includes(client)) {
      throw new Error(
        `Converting scenes.badge to Blocks requires PostgreSQL; found ${client}`,
      );
    }

    const column = await knex("information_schema.columns")
      .select("data_type")
      .whereRaw("table_schema = current_schema()")
      .where({ table_name: SCENE_TABLE, column_name: BADGE_COLUMN })
      .first();

    if (
      !column ||
      column.data_type === "json" ||
      column.data_type === "jsonb"
    ) {
      return;
    }

    if (
      column.data_type !== "character varying" &&
      column.data_type !== "text"
    ) {
      throw new Error(
        `Cannot convert scenes.badge from unexpected type ${column.data_type}`,
      );
    }

    await knex.raw(`
      ALTER TABLE "${SCENE_TABLE}"
      ALTER COLUMN "${BADGE_COLUMN}" DROP DEFAULT,
      ALTER COLUMN "${BADGE_COLUMN}" TYPE jsonb
      USING CASE
        WHEN "${BADGE_COLUMN}" IS NULL THEN NULL
        WHEN btrim("${BADGE_COLUMN}") = '' THEN '[]'::jsonb
        ELSE jsonb_build_array(
          jsonb_build_object(
            'type', 'paragraph',
            'children', jsonb_build_array(
              jsonb_build_object('type', 'text', 'text', "${BADGE_COLUMN}")
            )
          )
        )
      END
    `);
  },

  async down() {},
};
