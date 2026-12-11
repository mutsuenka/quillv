import { bullets, OpError, Plugin, section, today } from "@vaultite/core/plugins.ts"
import { isArchived, type Item, joinPath, Kind, safeName, sortBy, str, truthy } from "@vaultite/core/vault.ts"

export const plugin = new Plugin(import.meta.url)

const DATE = /^\d{4}-\d\d-\d\d$/
const TAG = /(?:^|\s)#([\p{L}][\p{L}\p{N}_/-]*)/gu
const EMBED = /!\[\[[^\]\n]+\]\]|!\[[^\]\n]*\]\([^)\n]+\)/g
const folder = () => str(plugin.settings({}).folder).trim() || "Posts"

const UNTITLED = "Untitled"
/** A file's name as its title, unless it's the name a post without one got ("Untitled", "Untitled 2"). */
const stemTitle = (name: string) => (new RegExp(`^${UNTITLED}( \\d+)?$`).test(name.trim()) ? "" : name.trim())

function parse(fm: Item, body: string, stem: string): [Item, string[]] {
  const problems: string[] = []
  const dated = /^(\d{4}-\d\d-\d\d)\s*(.*)$/.exec(stem)
  if (!truthy(fm.date) && !dated) problems.push("missing `date:`")
  return [{
    title: "title" in fm ? str(fm.title ?? "") : stemTitle(dated ? dated[2] : stem),
    date: truthy(fm.date) ? str(fm.date) : (dated ? dated[1] : ""),
    tags: Array.isArray(fm.tags) ? fm.tags.map(String) : [],
    pinned: !!fm.pinned,
    body: body.trim(),
  }, problems]
}

function render(post: Item): [Item, string] {
  const fm: Item = { date: post.date, title: str(post.title) }
  if (post.tags?.length) fm.tags = post.tags
  if (post.pinned) fm.pinned = true
  return [fm, post.body ? `${str(post.body).trim()}\n` : ""]
}

function filename(post: Item) {
  const first = str(post.body).replace(EMBED, " ").split("\n").map((l) => l.replace(/^#+\s*/, "").trim()).find(Boolean) ?? ""
  const name = str(post.title).trim() || first.slice(0, 60)
  return joinPath(folder(), `${str(post.date) || today()} ${safeName(name) || UNTITLED}`)
}

plugin.kind(new Kind({
  type: "post", collection: "posts", folder: "Posts", label: "Posts", recursive: true,
  parse, render, filename,
  prepare(post) {
    if (!post.date) post.date = today()
    if (!DATE.test(str(post.date))) throw new OpError("`date` is YYYY-MM-DD")
    if (!truthy(post.title) && !truthy(post.body)) throw new OpError("a post needs a `title` or a `body`")
    post.tags ??= []
    return post
  },
  merge: (old, patch) => ({ ...old, ...patch, tags: patch.tags ?? old.tags }),
  order: (posts) => sortBy(posts, (p) => [p.date, p.modified], true),
}))

interface Query { tag?: string; search?: string; limit?: number }
function query(q: Query): Item[] {
  let out = plugin.vault.items("posts").filter((p) => !isArchived(p))
  if (q.tag) out = out.filter((p) => (p.tags ?? []).includes(q.tag))
  if (q.search) {
    const s = q.search.toLowerCase()
    out = out.filter((p) => `${str(p.title)}\n${str(p.body)}`.toLowerCase().includes(s))
  }
  out = [...out.filter((p) => p.pinned), ...out.filter((p) => !p.pinned)]
  return out.slice(0, q.limit || 30)
}

plugin.route("GET", "quill/feed", (req) => query({ tag: req.query.tag, search: req.query.search, limit: Number(req.query.limit) || 30 }))

plugin.route("GET", "quill/tags", () => {
  const tags = new Map<string, number>()
  for (const p of plugin.vault.items("posts")) {
    if (isArchived(p)) continue
    for (const t of p.tags ?? []) tags.set(t, (tags.get(t) ?? 0) + 1)
  }
  return [...tags.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }))
})

plugin.op({
  id: "quill.add",
  cli: "quill",
  mcp: "add_post",
  summary: "Write a post (a title and a body, like a blog or Tumblr post) as its own Markdown file in Posts.",
  help: `A post is one file in Posts (Quill's settings name the folder): \`date\`, \`title\`, \`tags\` in its frontmatter,
the body Markdown. #tags in the body are added to its tags. Media goes in the body as embeds, the vault's files as
![[Photo.jpg]] (images, audio, video, PDFs: whatever the app shows) and the web's as ![](https://...).

  vau quill "Why I keep a diary" --body "Because memory lies."
  vau quill "Weekend in Solo" --body "..." --tags travel,family`,
  kind: "write",
  params: {
    title: { type: "string", description: "the post's title" },
    body: { type: "string", description: "the post's text (Markdown)" },
    tags: { type: "string", description: "comma-separated tags" },
    date: { type: "string", format: "date", description: "YYYY-MM-DD, the user's local date (default today)" },
    pinned: { type: "boolean", description: "keep it at the top of the feed" },
  },
  args: ["title"],
  run: async (p, ctx) => {
    const title = str(p.title).trim(), body = str(p.body).trim()
    if (!title && !body) throw new OpError("say what to post with `title` or `body`")
    const inline = [...body.matchAll(TAG)].map((m) => m[1])
    const explicit = str(p.tags).split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean)
    const post = { title, body, date: str(p.date) || today(), tags: [...new Set([...explicit, ...inline])], pinned: !!p.pinned }
    const r = await ctx.api("POST", "posts", [post]) as { ids?: (string | null)[] }
    const id = r.ids?.[0]
    return { path: id ? `${id}.md` : null, title: title || null }
  },
  text: (r) => `Posted${r.title ? ` "${r.title}"` : ""}${r.path ? ` (${r.path})` : ""}.`,
  did: (p) => ({ action: "create", text: `Post: ${str(p.title) || str(p.body).slice(0, 60)}` }),
})

plugin.op({
  id: "quill.list",
  cli: "quill list",
  mcp: "list_posts",
  summary: "Recent posts, newest first (pinned on top), by tag or text.",
  kind: "read",
  params: {
    tag: { type: "string", description: "only posts with this tag" },
    search: { type: "string", description: "text to look for in titles and bodies" },
    limit: { type: "number", description: "how many (default 20)" },
  },
  run: (p) => {
    const posts = query({ tag: p.tag, search: p.search, limit: p.limit || 20 })
    return { posts: posts.map((x) => ({ date: x.date, title: x.title, tags: x.tags, pinned: x.pinned, path: `${x.id}.md` })), count: posts.length }
  },
  text: (r) => (r.count ? bullets(r.posts.map((x: Item) => `${x.date}: ${x.title || "(untitled)"} (${x.path})`)) : "No posts found."),
})

plugin.block("posts", (ctx) => {
  const tag = typeof ctx.options.tag === "string" && ctx.options.tag ? ctx.options.tag : undefined
  const posts = query({ tag, limit: Number(ctx.options.limit) || 10 })
  ctx.source(posts)
  const title = `Posts${tag ? ` #${tag}` : ""}`
  if (!posts.length) return section(title, "_No posts yet (`vau quill \"a title\" --body \"...\"` writes one)._")
  return section(title, bullets(posts.map((x) => `${x.date}${x.pinned ? " (pinned)" : ""}: ${x.title || str(x.body).split("\n")[0]} (${x.id}.md)`)))
})
