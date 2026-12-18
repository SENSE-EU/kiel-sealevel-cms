import type { Core, Struct } from "@strapi/strapi";

type FieldMetadata = {
  edit: { label?: string; [key: string]: unknown };
  list: { label?: string; [key: string]: unknown };
};

type FieldMetadatas = Record<string, FieldMetadata>;

function formatDefaultLabel(value: string) {
  const words = value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) =>
      word.length > 1 && word === word.toUpperCase()
        ? word
        : word.toLowerCase(),
    );

  const label = words.join(" ");
  return label ? `${label[0].toUpperCase()}${label.slice(1)}` : value;
}

function formatCustomLabel(value: string) {
  const label = value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return label ? `${label[0].toUpperCase()}${label.slice(1)}` : value;
}

function formatLabel(fieldName: string, label?: string) {
  const currentLabel = label?.trim() || fieldName;
  const isCamelCase =
    !/[\s_-]/.test(currentLabel) && /[a-z0-9][A-Z]/.test(currentLabel);

  if (currentLabel.toLowerCase() === fieldName.toLowerCase()) {
    return formatDefaultLabel(fieldName);
  }

  return isCamelCase
    ? formatDefaultLabel(currentLabel)
    : formatCustomLabel(currentLabel);
}

export function formatFieldLabels(metadatas: FieldMetadatas) {
  let changed = false;
  const formatted = Object.fromEntries(
    Object.entries(metadatas).map(([fieldName, metadata]) => {
      const editLabel = formatLabel(fieldName, metadata.edit.label);
      const listLabel = formatLabel(fieldName, metadata.list.label);

      if (
        editLabel === metadata.edit.label &&
        listLabel === metadata.list.label
      ) {
        return [fieldName, metadata];
      }

      changed = true;
      return [
        fieldName,
        {
          ...metadata,
          edit: { ...metadata.edit, label: editLabel },
          list: { ...metadata.list, label: listLabel },
        },
      ];
    }),
  );

  return { changed, metadatas: formatted };
}

export async function configureFieldLabels(strapi: Core.Strapi) {
  const contentTypeService = strapi
    .plugin("content-manager")
    .service("content-types");
  const componentService = strapi
    .plugin("content-manager")
    .service("components");

  for (const contentType of contentTypeService.findDisplayedContentTypes()) {
    const { uid: _uid, ...configuration } =
      await contentTypeService.findConfiguration(contentType);
    const result = formatFieldLabels(configuration.metadatas);

    if (result.changed) {
      await contentTypeService.updateConfiguration(contentType, {
        ...configuration,
        metadatas: result.metadatas,
      });
    }
  }

  const components =
    componentService.findAllComponents() as Struct.ComponentSchema[];

  for (const component of components) {
    const {
      uid: _uid,
      category: _category,
      ...configuration
    } = await componentService.findConfiguration(component);
    const result = formatFieldLabels(configuration.metadatas);

    if (result.changed) {
      await componentService.updateConfiguration(component, {
        ...configuration,
        metadatas: result.metadatas,
      });
    }
  }
}
