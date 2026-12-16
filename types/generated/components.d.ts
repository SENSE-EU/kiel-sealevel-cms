import type { Schema, Struct } from "@strapi/strapi";

export interface SharedImage extends Struct.ComponentSchema {
  collectionName: "components_shared_images";
  info: {
    description: "Image with localized metadata";
    displayName: "Image";
  };
  attributes: {
    alternativeText: Schema.Attribute.Text;
    caption: Schema.Attribute.Text;
    image: Schema.Attribute.Media<"images"> & Schema.Attribute.Required;
  };
}

declare module "@strapi/strapi" {
  export namespace Public {
    export interface ComponentSchemas {
      "shared.image": SharedImage;
    }
  }
}
