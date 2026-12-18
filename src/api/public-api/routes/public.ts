export default {
  routes: [
    {
      method: "GET",
      path: "/public/site",
      handler: "content.site",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/public/pages/:slug",
      handler: "content.page",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/public/scenes",
      handler: "scenes.list",
      config: { auth: false },
    },
    {
      method: "GET",
      path: "/public/scenes/:slug",
      handler: "scenes.detail",
      config: { auth: false },
    },
  ],
};
