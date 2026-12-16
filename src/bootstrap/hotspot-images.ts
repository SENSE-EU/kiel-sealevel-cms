import type { Core } from "@strapi/strapi";
import { z } from "zod";

const HOTSPOT_UID = "api::hotspot.hotspot";
const MIGRATION_VERSION = "hotspot-images-v2";
const SNAPSHOT_KEY = "hotspot-images-v2-snapshot";

const snapshotSchema = z.object({
  version: z.literal(1),
  galleries: z.array(
    z.object({
      documentId: z.string(),
      locale: z.string(),
      images: z.array(
        z.object({
          image: z.number(),
          caption: z.string(),
          alternativeText: z.string(),
        }),
      ),
    }),
  ),
});

export async function migrateHotspotImagesOnce(strapi: Core.Strapi) {
  const store = strapi.store({ type: "core", name: "content-migrations" });

  if ((await store.get({ key: MIGRATION_VERSION })) === true) {
    await store.delete({ key: SNAPSHOT_KEY });
    return;
  }

  const storedSnapshot = await store.get({ key: SNAPSHOT_KEY });

  if (storedSnapshot === null) {
    await store.set({ key: MIGRATION_VERSION, value: true });
    return;
  }

  const snapshot = snapshotSchema.safeParse(storedSnapshot);

  if (!snapshot.success) {
    throw new Error("Hotspot image migration snapshot is invalid");
  }

  const hotspots = strapi.documents(HOTSPOT_UID);
  let migrated = 0;

  for (const gallery of snapshot.data.galleries) {
    const hotspot = await hotspots.findOne({
      documentId: gallery.documentId,
      locale: gallery.locale,
      populate: {
        images: {
          fields: ["id"],
        },
      },
    });

    if (!hotspot) {
      throw new Error(
        `Hotspot image migration could not find document "${gallery.documentId}" for locale "${gallery.locale}"`,
      );
    }

    if ((hotspot.images?.length ?? 0) > 0) {
      continue;
    }

    await hotspots.update({
      documentId: gallery.documentId,
      locale: gallery.locale,
      data: { images: gallery.images },
    });
    migrated += 1;
  }

  await store.set({ key: MIGRATION_VERSION, value: true });
  await store.delete({ key: SNAPSHOT_KEY });

  strapi.log.info(
    `Hotspot image migration complete: ${migrated} localized galleries migrated`,
  );
}
