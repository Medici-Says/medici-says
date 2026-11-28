// Спільні налаштування для українських статей.
// Чернетка (draft: true) — немає на сайті, у списку і в sitemap.
// translationKey пов'язує статтю з її англійською версією.
export default {
  layout: "post.njk",
  eleventyComputed: {
    permalink: (data) => (data.draft ? false : `/${data.slug || data.page.fileSlug}/`),
    eleventyExcludeFromCollections: (data) => Boolean(data.draft),
    translationKey: (data) => data.translationKey || data.slug || data.page.fileSlug,
  },
};
