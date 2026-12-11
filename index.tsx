import { useCallback, useRef, useState } from "react"
import { Feather, Pin, Search, X } from "lucide-react"
import {
  definePlugin, Empty, fmtDay, Loading, Markdown, notify, openFile, op,
  Panel, SidebarHeading, today, useBusy, useLive, usePluginSettings, type BlockCtx, type SidebarCtx,
} from "@vaultite"
import { AttachButton, fromMedia, MEDIA_CSS, MediaPreview, useAttach, withEmbeds, withoutEmbed } from "./media"

interface Post { id: string; date: string; title: string; body: string; tags: string[]; pinned?: boolean }
interface Tag { tag: string; count: number }

const LINE = "var(--border)"
const PREVIEW_LINES = 8

function groupByDate(posts: Post[]): [string, Post[]][] {
  const groups = new Map<string, Post[]>()
  for (const p of posts) {
    const key = p.pinned ? "pinned" : p.date
    const list = groups.get(key)
    if (list) list.push(p)
    else groups.set(key, [p])
  }
  return [...groups.entries()]
}

function dateLabel(date: string): string {
  if (date === "pinned") return "Pinned"
  const t = today()
  if (date === t) return "Today"
  const d = new Date(`${t}T12:00:00`)
  d.setDate(d.getDate() - 1)
  if (date === d.toISOString().slice(0, 10)) return "Yesterday"
  return fmtDay(date)
}

function Compose({ onSent }: { onSent?: () => void }) {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [busy, run] = useBusy()
  const [settings] = usePluginSettings("quill")
  const folder = (typeof settings?.folder === "string" && settings.folder.trim()) || "Posts"
  const from = `${folder.replace(/\/+$/, "")}/New post.md`
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const insert = useCallback((embeds: string) => { setBody((t) => withEmbeds(t, embeds)); bodyRef.current?.focus() }, [])
  const attach = useAttach(from, insert)
  const ready = !!(title.trim() || body.trim()) && !attach.busy

  const send = useCallback(() => {
    if (!title.trim() && !body.trim()) return
    if (attach.busy) return
    void run(async () => {
      await op("quill.add", { title: title.trim(), body: body.trim(), date: today() })
      setTitle("")
      setBody("")
      notify("Posted")
      onSent?.()
    })
  }, [title, body, run, onSent, attach.busy])

  const onKey = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() }
  }, [send])

  return (
    <div className="border-b border-border px-3 pb-3" data-quill-compose {...attach.box}>
      <style>{MEDIA_CSS}</style>
      <div className="rounded-lg border border-input bg-background focus-within:border-ring">
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={onKey} placeholder="Title"
          className="w-full bg-transparent px-3 pt-2.5 pb-1 text-[15px] font-semibold text-foreground placeholder:text-muted-foreground focus:outline-none" />
        <textarea ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={onKey} placeholder="Write something" rows={Math.min(14, Math.max(4, body.split("\n").length))}
          className="block w-full resize-y bg-transparent px-3 pt-1 pb-2 text-[13px] leading-[1.6] text-foreground placeholder:text-muted-foreground focus:outline-none" />
        <div className="px-3 pb-2"><MediaPreview text={body} from={from} onRemove={(m) => setBody((t) => withoutEmbed(t, m))} /></div>
        <div className="flex items-center gap-2 border-t border-border py-1.5 pr-3 pl-1.5">
          <AttachButton busy={attach.busy} onFiles={(f) => void attach.add(f)} />
          <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">{"\u2318"}+Enter to post. #tags in the text. Paste or drop photos, audio, video and files.</span>
          <button type="button" disabled={busy || !ready} onClick={send}
            className="cursor-pointer rounded-md bg-primary px-3 py-1 text-[12px] font-medium text-primary-foreground disabled:cursor-default disabled:opacity-40">
            Post
          </button>
        </div>
      </div>
    </div>
  )
}

function PostEntry({ post, last }: { post: Post; last: boolean }) {
  const path = `${post.id}.md`
  const lines = post.body.split("\n")
  const more = lines.length > PREVIEW_LINES
  const preview = more ? lines.slice(0, PREVIEW_LINES).join("\n") : post.body
  const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")
  const title = post.title && !bare(post.body).startsWith(bare(post.title)) ? post.title : ""
  const extraTags = post.tags.filter((t) => !new RegExp(`(^|\\s)#${t.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?![\\p{L}\\p{N}_/-])`, "u").test(preview))
  const open = () => openFile(path)
  return (
    <div className="relative flex" style={{ paddingLeft: 28 }}>
      <div className="absolute top-0" style={{ left: 12, width: 1, backgroundColor: LINE, ...(last ? { height: 18 } : { bottom: 0 }) }} />
      <div className="absolute" style={{ left: 9, top: 15, width: 7, height: 7, borderRadius: "50%", backgroundColor: LINE }} />
      <article onClick={(e) => { if (!fromMedia(e)) open() }}
        className="mb-2 w-full min-w-0 cursor-pointer rounded-xl border border-border bg-background px-3.5 py-3 text-left shadow-sm transition-shadow hover:shadow-md">
        {post.pinned && (
          <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-foreground">
            <Pin className="size-3" /> {fmtDay(post.date)}
          </div>
        )}
        {title && (
          <button type="button" onClick={open} className="mb-1 block cursor-pointer text-left text-[16px] leading-[1.35] font-semibold text-foreground hover:underline">
            {title}
          </button>
        )}
        {preview && (
          <div className="vt-media text-[13px] leading-[1.6]">
            <Markdown text={preview} from={path} />
          </div>
        )}
        {(more || !title) && (
          <button type="button" onClick={open} className="mt-1.5 cursor-pointer text-[12px] font-medium text-primary hover:underline">
            {more ? "Read more" : "Open"}
          </button>
        )}
        {extraTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {extraTags.map((t) => (
              <span key={t} className="rounded-sm bg-foreground/[0.06] px-1.5 py-px text-[11px] text-foreground">#{t}</span>
            ))}
          </div>
        )}
      </article>
    </div>
  )
}

function DateHeader({ date, first }: { date: string; first: boolean }) {
  return (
    <div className="relative flex items-center" style={{ paddingLeft: 28, minHeight: 32 }}>
      {!first && <div className="absolute top-0" style={{ left: 12, width: 1, height: "50%", backgroundColor: LINE }} />}
      <div className="absolute bottom-0" style={{ left: 12, width: 1, height: "50%", backgroundColor: LINE }} />
      <div className="absolute grid place-items-center"
        style={{ left: 5, top: "50%", transform: "translateY(-50%)", width: 15, height: 15, borderRadius: "50%", backgroundColor: "var(--primary)" }}>
        {date === "pinned"
          ? <Pin style={{ width: 8, height: 8, color: "var(--primary-foreground)" }} />
          : <Feather style={{ width: 9, height: 9, color: "var(--primary-foreground)" }} />}
      </div>
      <span className="text-[12px] font-semibold text-foreground">{dateLabel(date)}</span>
    </div>
  )
}

function Feed({ posts, error, retry }: { posts: Post[] | undefined; error?: string; retry?: () => void }) {
  if (!posts) return <Loading error={error} retry={retry} />
  if (!posts.length) return <Empty className="px-3 py-6">No posts yet. Write your first one above.</Empty>
  const groups = groupByDate(posts)
  return (
    <div className="px-2 py-2">
      <style>{MEDIA_CSS}</style>
      {groups.map(([date, items], gi) => (
        <div key={date}>
          <DateHeader date={date} first={gi === 0} />
          {items.map((p, pi) => <PostEntry key={p.id} post={p} last={gi === groups.length - 1 && pi === items.length - 1} />)}
        </div>
      ))}
    </div>
  )
}

function TagFilter({ tags, active, onPick }: { tags: Tag[]; active: string | null; onPick: (t: string | null) => void }) {
  if (!tags.length) return null
  return (
    <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
      {active && (
        <button type="button" onClick={() => onPick(null)}
          className="flex cursor-pointer items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">
          #{active} <X className="size-3" />
        </button>
      )}
      {tags.filter((t) => t.tag !== active).slice(0, 12).map((t) => (
        <button key={t.tag} type="button" onClick={() => onPick(t.tag)}
          className="cursor-pointer rounded-full bg-foreground/[0.06] px-2 py-0.5 text-[11px] text-foreground hover:bg-foreground/[0.1]">
          #{t.tag} <span className="tabular-nums">{t.count}</span>
        </button>
      ))}
    </div>
  )
}

function feedRoute(limit: number, tag: string | null | undefined, search?: string) {
  const q = new URLSearchParams()
  q.set("limit", String(limit))
  if (tag) q.set("tag", tag)
  if (search?.trim()) q.set("search", search.trim())
  return `quill/feed?${q}`
}

function QuillPanel({ open }: SidebarCtx) {
  const [tag, setTag] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [searching, setSearching] = useState(false)
  const { data: posts, error, retry } = useLive<Post[]>(feedRoute(30, tag, search), undefined, true)
  const { data: tags } = useLive<Tag[]>("quill/tags", undefined, true)
  if (!open) return null
  return (
    <div className="flex h-full flex-col">
      <Compose onSent={retry} />
      <div className="flex items-center gap-1 border-b border-border px-3 py-1.5">
        <SidebarHeading title={tag ? `#${tag}` : "Posts"} open />
        <div className="flex-1" />
        <button type="button" onClick={() => setSearching(!searching)} aria-label="Search posts"
          className="grid size-7 cursor-pointer place-items-center rounded-md text-foreground hover:bg-foreground/[0.06]">
          <Search className="size-3.5" />
        </button>
      </div>
      {searching && (
        <div className="border-b border-border px-3 py-2">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search posts"
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-[13px] placeholder:text-muted-foreground focus:border-ring focus:outline-none" />
        </div>
      )}
      <TagFilter tags={tags ?? []} active={tag} onPick={setTag} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Feed posts={posts} error={error} retry={retry} />
      </div>
    </div>
  )
}

function PostsBlock({ options }: BlockCtx) {
  const tag = typeof options.tag === "string" ? options.tag : undefined
  const { data: posts, error, retry } = useLive<Post[]>(feedRoute(Number(options.limit) || 10, tag), undefined, true)
  return (
    <Panel title={`Posts${tag ? ` #${tag}` : ""}`} icon={Feather}>
      {options.compose !== false && <div className="pt-1"><Compose onSent={retry} /></div>}
      <Feed posts={posts} error={error} retry={retry} />
    </Panel>
  )
}

function QuillView() {
  const [tag, setTag] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const { data: posts, error, retry } = useLive<Post[]>(feedRoute(100, tag, search), undefined, true)
  const { data: tags } = useLive<Tag[]>("quill/tags", undefined, true)
  return (
    <div className="mx-auto max-w-2xl pb-10">
      <h1 className="mb-4 text-[22px] leading-[28px] font-bold">Posts</h1>
      <Compose onSent={retry} />
      <div className="mt-3"><TagFilter tags={tags ?? []} active={tag} onPick={setTag} /></div>
      <div className="py-2">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search posts"
          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-[13px] placeholder:text-muted-foreground focus:border-ring focus:outline-none" />
      </div>
      <Feed posts={posts} error={error} retry={retry} />
    </div>
  )
}

export default definePlugin({
  blocks: { posts: (ctx) => <PostsBlock {...ctx} /> },
  commands: [{
    id: "quill:new", name: "New post", icon: "feather", label: "Post",
    run: () => {
      const el = document.querySelector<HTMLInputElement>("[data-quill-compose] input")
      if (el) { el.focus(); return }
      notify("Open the Quill panel in the sidebar to write a post")
    },
  }],
  sidebar: {
    quill: {
      title: "Quill", names: ["quill", "posts", "blog", "write a post"],
      sort: 37, hidden: true, view: "quill-feed", flyout: { icon: Feather, width: 380 },
      render: (ctx) => <QuillPanel {...ctx} />,
    },
  },
  views: {
    "quill-feed": { icon: Feather, title: () => "Posts", render: () => <QuillView /> },
  },
  files: { types: ["post"], icon: Feather, tint: "var(--purple)" },
})
