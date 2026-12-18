import type { Schema, Struct } from "@strapi/strapi";

export interface PagesContentCard extends Struct.ComponentSchema {
  collectionName: "components_pages_content_cards";
  info: {
    displayName: "Content card";
  };
  attributes: {
    body: Schema.Attribute.Blocks & Schema.Attribute.Required;
    fullWidth: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 40;
      }>;
    link: Schema.Attribute.Component<"shared.link", false>;
  };
}

export interface PagesPartners extends Struct.ComponentSchema {
  collectionName: "components_pages_partners_sections";
  info: {
    displayName: "Partners";
  };
  attributes: {
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 40;
      }>;
    partners: Schema.Attribute.Component<"shared.partner", true>;
  };
}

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

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: "components_shared_links";
  info: {
    displayName: "Link";
  };
  attributes: {
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 100;
      }>;
    page: Schema.Attribute.Relation<"manyToOne", "api::page.page">;
    url: Schema.Attribute.String;
  };
}

export interface SharedPartner extends Struct.ComponentSchema {
  collectionName: "components_shared_partners";
  info: {
    displayName: "Partner";
  };
  attributes: {
    alternativeText: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 260;
      }>;
    description: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 350;
      }>;
    logo: Schema.Attribute.Media<"images">;
    name: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 40;
      }>;
    url: Schema.Attribute.String;
  };
}

declare module "@strapi/strapi" {
  export namespace Public {
    export interface ComponentSchemas {
      "pages.content-card": PagesContentCard;
      "pages.partners": PagesPartners;
      "shared.image": SharedImage;
      "shared.link": SharedLink;
      "shared.partner": SharedPartner;
    }
  }
}
