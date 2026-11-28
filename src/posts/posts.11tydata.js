// Спільні налаштування для всіх статей.
// Якщо в статті увімкнено «Чернетка» (draft: true) — її немає на сайті,
// у списку статей і в sitemap.
export default {
  layout: "post.njk",
  eleventyComputed: {
    permalink: (data) => (data.draft ? false : `/${data.slug || data.page.fileSlug}/`),
    eleventyExcludeFromCollections: (data) => Boolean(data.draft),
  },
};
