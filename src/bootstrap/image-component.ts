import type { Core } from "@strapi/strapi";

const IMAGE_COMPONENT_UID = "shared.image";

export async function configureImageComponent(strapi: Core.Strapi) {
  const componentService = strapi
    .plugin("content-manager")
    .service("components");
  const component = componentService.findComponent(IMAGE_COMPONENT_UID);
  const {
    uid: _uid,
    category: _category,
    ...configuration
  } = await componentService.findConfiguration(component);
  const alternativeTextMetadata = configuration.metadatas.alternativeText ?? {};

  await componentService.updateConfiguration(component, {
    ...configuration,
    settings: {
      ...configuration.settings,
      mainField: "caption",
    },
    metadatas: {
      ...configuration.metadatas,
      alternativeText: {
        ...alternativeTextMetadata,
        edit: {
          ...alternativeTextMetadata.edit,
          label: "alternative text",
        },
      },
    },
    layouts: {
      ...configuration.layouts,
      edit: [
        [{ name: "image", size: 12 }],
        [{ name: "caption", size: 12 }],
        [{ name: "alternativeText", size: 12 }],
      ],
    },
  });
}
