import markdownIt from "markdown-it";
import { readFileSync } from "node:fs";

const md = markdownIt({ html: true, linkify: true, typographer: false, breaks: true });

const MONTHS = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень",
  "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];

// Посилання на інші сайти відкриваються в новій вкладці, а блог лишається відкритим
const SITE_HOST = "medici-says.github.io";
const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, opts, env, self) => self.renderToken(tokens, idx, opts));
md.renderer.rules.link_open = (tokens, idx, opts, env, self) => {
  const href = tokens[idx].attrGet("href") || "";
  if (/^https?:\/\//i.test(href) && !href.includes(SITE_HOST)) {
    tokens[idx].attrSet("target", "_blank");
    tokens[idx].attrSet("rel", "noopener");
  }
  return defaultLinkOpen(tokens, idx, opts, env, self);
};

// Якорі для заголовків (## і ###) — щоб на них могли вести посилання змісту
md.core.ruler.push("heading_ids", (state) => {
  const used = state.env.__ids || (state.env.__ids = {});
  const t = state.tokens;
  for (let i = 0; i < t.length; i++) {
    if (t[i].type !== "heading_open" || !/^h[23]$/.test(t[i].tag)) continue;
    const text = t[i + 1].children.map((c) => c.content).join("");
    let id = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "section";
    if (used[id]) id += "-" + ++used[id]; else used[id] = 1;
    t[i].attrSet("id", id);
  }
});

const MONTHS_EN =["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

const esc =(s = "") => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const inline = (s = "") => md.renderInline(String(s));

function figure(src, caption, cls = "") {
  if (!src) return "";
  const cap = caption ? `<figcaption>${inline(caption)}</figcaption>` : "";
  // Власне відео (mp4): постер — файл з тією ж назвою .jpg поруч
  const media = /\.mp4$/i.test(src)
    ? `<video src="${esc(src)}" poster="${esc(src.replace(/\.mp4$/i, ".jpg"))}" controls playsinline preload="none"></video>`
    : `<img src="${esc(src)}" alt="${esc(caption)}"${dimsAttr(src)} loading="lazy">`;
  return `<figure${cls ? ` class="${cls}"` : ""}>${media}${cap}</figure>`;
}

// Ширина й висота JPEG (читаємо заголовок файлу); null — якщо не вдалось
function dims(src = "") {
  const file = "src" + String(src).replace(/\.mp4$/i, ".jpg");
  try {
    const b = readFileSync(file);
    let i = 2;
    while (i < b.length) {
      const m = b[i + 1], len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
        return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + len;
    }
  } catch {}
  return null;
}
// Ширина/висота; 0.75 — якщо не вдалось
function aspect(src = "") {
  const d = dims(src);
  return d ? +(d[0] / d[1]).toFixed(4) : 0.75;
}
// Розміри у тегу — щоб сторінка не «стрибала», поки фото вантажаться
function dimsAttr(src) {
  const d = /\.jpe?g$/i.test(src) ? dims(src) : null;
  return d ? ` width="${d[0]}" height="${d[1]}"` : "";
}

function videoEmbed(url = "") {
  url = String(url).trim();
  let m;
  if ((m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)))
    return `https://www.youtube-nocookie.com/embed/${m[1]}`;
  if ((m = url.match(/wistia\.(?:com|net)\/(?:medias|embed\/iframe)\/(\w+)/)))
    return `https://fast.wistia.net/embed/iframe/${m[1]}`;
  if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)))
    return `https://player.vimeo.com/video/${m[1]}`;
  return null;
}

export default function (eleventyConfig) {
  eleventyConfig.setLibrary("md", md);
  // Новий стиль одразу після публікації, без старого кешу
  eleventyConfig.addGlobalData("buildTime", Date.now());

  eleventyConfig.addPassthroughCopy({ "src/images": "images" });
  eleventyConfig.addPassthroughCopy({ "src/videos": "videos" });
  eleventyConfig.addPassthroughCopy({ "src/admin": "admin" });
  eleventyConfig.ignores.add("src/admin/**");
  eleventyConfig.addPassthroughCopy({ "src/style.css": "style.css" });
  eleventyConfig.addPassthroughCopy({ "src/lightbox.js": "lightbox.js" });

  // Українські й англійські статті — окремі колекції
  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("src/posts/*.md").sort((a, b) => b.date - a.date));
  eleventyConfig.addCollection("postsEn", (api) =>
    api.getFilteredByGlob("src/en/posts/*.md").sort((a, b) => b.date - a.date));

  eleventyConfig.addFilter("monthYear", (d, lang = "uk") => {
    const date = new Date(d);
    const m = lang === "en" ? MONTHS_EN : MONTHS;
    return `${m[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  });

  // Адреса цієї ж сторінки іншою мовою (за translationKey)
  eleventyConfig.addFilter("altUrl", (all, key, lang) => {
    if (!key) return null;
    const hit = (all || []).find((p) => p.data.translationKey === key && (p.data.lang || "uk") !== lang && p.url);
    return hit ? hit.url : null;
  });
  eleventyConfig.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  eleventyConfig.addFilter("md", (s) => md.render(String(s || "")));

  // Зміст статті з її заголовків ## і ### (показуємо, якщо розділів хоча б три)
  eleventyConfig.addFilter("toc", (html = "") => {
    const items = [...String(html).matchAll(/<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g)]
      .map(([, lvl, id, inner]) => ({ lvl: +lvl, id, text: inner.replace(/<[^>]+>/g, "").trim() }));
    if (items.filter((x) => x.lvl === 2).length < 3) return "";
    return items.map((x) => `<li class="toc-h${x.lvl}"><a href="#${x.id}">${x.text}</a></li>`).join("");
  });

  // ---- Блоки для статей (ті самі є в адмінці) ----

  // Фото з підписом
  eleventyConfig.addShortcode("photo", (src, caption = "", wide = "") =>
    figure(src, caption, wide === "wide" ? "wide" : ""));

  // Галерея з 2–3 фото
  eleventyConfig.addShortcode("gallery", (...args) => {
    const items = [];
    for (let i = 0; i < args.length; i += 2) if (args[i]) items.push([args[i], args[i + 1] || ""]);
    return `<div class="gallery" style="--n:${Math.min(items.length, 3)}">${items.map(([s, c]) => figure(s, c)).join("")}</div>`;
  });

  // Дві колонки: у кожній — фото (за бажанням) і текст (за бажанням)
  // Ряд «по ширині»: усі кадри в ряду однакової висоти й разом заповнюють
  // всю ширину колонки — без порожніх місць. Пропорції беремо з самого файлу
  // (для відео — з постера .jpg поруч).
  // Останній аргумент, що не є шляхом (не починається з «/»), — підпис під рядом.
  eleventyConfig.addShortcode("row", (...srcs) => {
    const items = srcs.filter((x) => x && /^\//.test(String(x).trim()));
    const caption = srcs.filter((x) => x && !/^\//.test(String(x).trim())).pop() || "";
    const tiles = items.map((x) => {
      const r = aspect(x);
      return `<div class="tile" style="flex:${r} ${r} 0;aspect-ratio:${r}">${figure(x, "")}</div>`;
    });
    const cap = caption ? `<p class="tiles-caption">${inline(caption)}</p>` : "";
    return `<div class="tiles">${tiles.join("")}</div>${cap}`;
  });

  eleventyConfig.addPairedShortcode("columns", (content, limg = "", lcap = "", rimg = "", rcap = "", ratio = "equal") => {
    const [left = "", right = ""] = content.split("<!--right-->");
    const col = (img, cap, text) => `<div>${figure(img, cap)}${text.trim() ? md.render(text.trim()) : ""}</div>`;
    const cls = ratio === "left" ? "split wide-text" : ratio === "right" ? "split wide-right" : "split";
    return `<div class="${cls}">${col(limg, lcap, left)}${col(rimg, rcap, right)}</div>`;
  });

  // Відео з YouTube, Wistia або Vimeo
  eleventyConfig.addShortcode("video", (url, caption = "") => {
    if (/\.mp4$/i.test(String(url).trim())) return figure(String(url).trim(), caption, "clip");
    const src = videoEmbed(url);
    if (!src) return `<p><a href="${esc(url)}">${esc(url)}</a></p>`;
    const cap = caption ? `<figcaption>${inline(caption)}</figcaption>` : "";
    return `<figure><div class="video"><iframe src="${src}" title="${esc(caption || "Відео")}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>${cap}</figure>`;
  });

  // Виноска на блакитному фоні
  eleventyConfig.addPairedShortcode("callout", (content) =>
    `<div class="callout">${md.render(content.trim())}</div>`);

  return {
    dir: { input: "src", output: "_site", includes: "_includes", data: "_data" },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
