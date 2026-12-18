import {
  PartnerUrlSchema,
  PublicHrefSchema,
  type Locale,
  type PublicLinkDto,
} from "../../../../packages/api-contracts/src";
import type {
  PageDocument,
  PublishedPageLookup,
  SiteDocument,
} from "../services/content";
import { mapMedia } from "./media";

type LinkComponent = NonNullable<SiteDocument["navigation"]>[number];

async function mapLink(
  link: LinkComponent | null | undefined,
  locale: Locale,
  publishedPage: PublishedPageLookup,
): Promise<PublicLinkDto | null> {
  if (!link?.label) {
    return null;
  }

  if (link.page?.documentId) {
    const page = await publishedPage(link.page.documentId, locale);

    return page?.slug ? { label: link.label, href: `/${page.slug}` } : null;
  }

  const href = PublicHrefSchema.safeParse(link.url);

  return href.success ? { label: link.label, href: href.data } : null;
}

async function mapLinks(
  links: LinkComponent[] | null | undefined,
  locale: Locale,
  publishedPage: PublishedPageLookup,
) {
  const mapped = await Promise.all(
    (links ?? []).map((link) => mapLink(link, locale, publishedPage)),
  );

  return mapped.filter((link): link is PublicLinkDto => link !== null);
}

export async function mapSiteSettings(
  site: SiteDocument,
  locale: Locale,
  publishedPage: PublishedPageLookup,
  serverUrl: string,
) {
  return {
    landingTitle: site.landingTitle,
    landingDescription: site.landingDescription,
    landingBackground: mapMedia(site.landingBackground, serverUrl),
    navigation: await mapLinks(site.navigation, locale, publishedPage),
    footerLinks: await mapLinks(site.footerLinks, locale, publishedPage),
  };
}

export async function mapPage(
  page: PageDocument,
  locale: Locale,
  publishedPage: PublishedPageLookup,
  serverUrl: string,
) {
  const content = [];

  for (const section of page.content ?? []) {
    if (section.__component === "pages.content-card") {
      content.push({
        type: "content-card" as const,
        heading: section.heading,
        body: section.body,
        fullWidth: section.fullWidth ?? false,
        link: await mapLink(section.link, locale, publishedPage),
      });
      continue;
    }

    if (section.__component === "pages.partners") {
      content.push({
        type: "partners" as const,
        heading: section.heading,
        partners: (section.partners ?? []).map((partner) => {
          const url = PartnerUrlSchema.safeParse(partner.url);

          return {
            name: partner.name,
            logo: mapMedia(partner.logo, serverUrl),
            alternativeText: partner.alternativeText ?? "",
            description: partner.description ?? "",
            url: url.success ? url.data : null,
          };
        }),
      });
    }
  }

  return {
    id: page.documentId,
    title: page.title,
    slug: page.slug,
    content,
  };
}
