// English articles. translationKey = slug of the Ukrainian original.
export default {
  layout: "post.njk",
  eleventyComputed: {
    permalink: (data) => (data.draft ? false : `/en/${data.slug || data.page.fileSlug}/`),
    eleventyExcludeFromCollections: (data) => Boolean(data.draft),
  },
};
