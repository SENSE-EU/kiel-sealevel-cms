import type { Core } from "@strapi/strapi";

import { seedDemoOnce } from "./bootstrap/demo";
import { migrateDemoAnchorsOnce } from "./bootstrap/demo-anchors";
import { seedDemoMediaOnce } from "./bootstrap/demo-media";
import { configureFieldLabels } from "./bootstrap/field-labels";
import { migrateHotspotImagesOnce } from "./bootstrap/hotspot-images";
import { configureImageComponent } from "./bootstrap/image-component";
import { configureLocales } from "./bootstrap/locales";
import { seedSiteSettingsOnce } from "./bootstrap/site-settings";
import { createPageContentMiddleware } from "./middlewares/page-content";
import { createSceneModelMiddleware } from "./middlewares/scene-model";

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.documents.use(createPageContentMiddleware(strapi));
    strapi.documents.use(createSceneModelMiddleware(strapi));
  },

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await configureLocales(strapi);
    await seedDemoOnce(strapi);
    await seedSiteSettingsOnce(strapi);
    await seedDemoMediaOnce(strapi);
    await migrateDemoAnchorsOnce(strapi);
    await migrateHotspotImagesOnce(strapi);
    await configureImageComponent(strapi);
    await configureFieldLabels(strapi);
  },
};
