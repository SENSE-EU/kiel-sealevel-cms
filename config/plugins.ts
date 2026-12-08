import type { Core } from "@strapi/strapi";

const allowedMediaTypes = [
  "image/*",
  "video/*",
  "audio/*",
  "application/pdf",
  "model/gltf-binary",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.*",
  "text/plain",
  "text/csv",
];

const deniedTypes = [
  "image/svg+xml",
  "application/vnd.microsoft.portable-executable",
  "application/x-msdownload",
  "application/x-msdos-program",
  "application/x-executable",
  "application/x-dosexec",
  "application/x-sh",
  "text/x-shellscript",
  "application/x-mach-binary",
];

const azureUploadProvider = "strapi-provider-upload-azure-storage";

const config = ({
  env,
}: Core.Config.Shared.ConfigParams): Core.Config.Plugin => {
  const uploadProvider = env("UPLOAD_PROVIDER", "local");

  return {
    "users-permissions": {
      config: {
        jwtManagement: "refresh",
        sessions: {
          httpOnly: true,
        },
      },
    },
    upload: {
      config: {
        ...(uploadProvider === azureUploadProvider
          ? {
              provider: azureUploadProvider,
              providerOptions: {
                authType: "default",
                account: env("UPLOAD_AZURE_ACCOUNT"),
                accountKey: env("UPLOAD_AZURE_ACCOUNT_KEY"),
                serviceBaseURL: env("UPLOAD_AZURE_ENDPOINT"),
                containerName: env("UPLOAD_AZURE_CONTAINER"),
                cdnBaseURL: env("UPLOAD_AZURE_PUBLIC_URL"),
                defaultPath: env("UPLOAD_AZURE_PATH"),
                publicAccessType: "blob",
                createContainerIfNotExist: "true",
              },
            }
          : {}),
        security: {
          allowedTypes: allowedMediaTypes,
          deniedTypes,
        },
      },
    },
  };
};

export default config;
