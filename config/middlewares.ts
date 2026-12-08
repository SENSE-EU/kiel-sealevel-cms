import type { Core } from "@strapi/strapi";

function getMediaOrigin(publicUrl: string | undefined) {
  if (!publicUrl) {
    return null;
  }

  try {
    return new URL(publicUrl).origin;
  } catch {
    return null;
  }
}

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Middlewares => {
  const mediaOrigin = getMediaOrigin(env("UPLOAD_AZURE_PUBLIC_URL"));
  const securityMiddleware = mediaOrigin
    ? {
        name: "strapi::security",
        config: {
          contentSecurityPolicy: {
            useDefaults: true,
            directives: {
              "connect-src": ["'self'", "https:", mediaOrigin],
              "img-src": [
                "'self'",
                "data:",
                "blob:",
                "market-assets.strapi.io",
                mediaOrigin,
              ],
              "media-src": ["'self'", "data:", "blob:", mediaOrigin],
              ...(mediaOrigin.startsWith("http://")
                ? { upgradeInsecureRequests: null }
                : {}),
            },
          },
        },
      }
    : "strapi::security";

  return [
    "strapi::logger",
    "strapi::errors",
    securityMiddleware,
    "strapi::cors",
    "strapi::poweredBy",
    "strapi::query",
    "strapi::body",
    "strapi::session",
    "strapi::favicon",
    "strapi::public",
  ];
};

export default config;
