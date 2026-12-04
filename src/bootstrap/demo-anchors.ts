import type { Core } from "@strapi/strapi";

import demo from "./data/demo.json";

const LOCALES = ["de", "en"] as const;
const SCENE_UID = "api::scene.scene";
const HOTSPOT_UID = "api::hotspot.hotspot";
const MIGRATION_VERSION = "demo-anchors-v1";

const RENAMED_ANCHORS: Readonly<Record<string, string>> = {
  hs_1: "hs_pile",
  hs_2: "hs_corrosion",
  hs_3: "hs_survey",
  hs_4: "hs_lifting",
  hs_6: "hs_munimar",
};

const TITLE_FIXES: ReadonlyArray<{
  locale: (typeof LOCALES)[number];
  from: string;
  to: string;
}> = [{ locale: "de", from: "Sie wird gebprgen", to: "Sie wird geborgen" }];

export async function migrateDemoAnchorsOnce(strapi: Core.Strapi) {
  const store = strapi.store({ type: "core", name: "demo-seed" });

  if ((await store.get({ key: MIGRATION_VERSION })) === true) {
    return;
  }

  const scenes = await strapi.documents(SCENE_UID).findMany({
    locale: LOCALES[0],
    filters: { slug: demo.scene.slug },
  });

  if (scenes.length !== 1) {
    await store.set({ key: MIGRATION_VERSION, value: true });
    return;
  }

  const sceneDocumentId = scenes[0].documentId;
  const hotspots = strapi.documents(HOTSPOT_UID);
  let renamed = 0;
  let retitled = 0;

  for (const locale of LOCALES) {
    const existing = await hotspots.findMany({
      locale,
      filters: { scene: { documentId: sceneDocumentId } },
    });
    const anchorsInUse = new Set(existing.map(({ anchor }) => anchor));

    for (const hotspot of existing) {
      const newAnchor = hotspot.anchor
        ? RENAMED_ANCHORS[hotspot.anchor]
        : undefined;
      const titleFix = TITLE_FIXES.find(
        (fix) => fix.locale === locale && fix.from === hotspot.title,
      );
      const data: { anchor?: string; title?: string } = {};

      if (newAnchor && !anchorsInUse.has(newAnchor)) {
        data.anchor = newAnchor;
      }

      if (titleFix) {
        data.title = titleFix.to;
      }

      if (Object.keys(data).length === 0) {
        continue;
      }

      await hotspots.update({ documentId: hotspot.documentId, locale, data });

      if (data.anchor) {
        anchorsInUse.add(data.anchor);
        renamed += 1;
      }

      if (data.title) {
        retitled += 1;
      }
    }
  }

  await store.set({ key: MIGRATION_VERSION, value: true });

  strapi.log.info(
    `Demo anchor migration complete: ${renamed} anchors renamed, ${retitled} titles fixed`,
  );
}
