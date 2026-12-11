# Quill

Posts with a title and a body on a timeline, like a personal Tumblr, for [Vaultite](https://github.com/Vaultite/vaultite).

![Quill posts timeline](screenshot.png)

Each post is its own Markdown file, so your writing stays plain text you can open, edit and move like any other note.
For short passing thoughts, see [Chirp](https://github.com/mutsuenka/vaultite-chirp); Quill is for the longer ones.

## Features

- A timeline of your posts, newest first, with pinned ones on top and long posts folded behind **Read more**
- A box to write a post right above the timeline (Ctrl/⌘+Enter to post)
- Tags (`#travel`, `#notes`) written in the text, to filter the timeline
- Images, audio, video and PDFs: attach with the paperclip, paste, or drop them in
- A sidebar panel and a **New post** command, plus `vau quill` for the terminal and agents

## Install

1. Copy this repository's files into `<your vault>/.vaultite/plugins/quill/`.
2. Turn Quill on in Vaultite and allow it (or run `vau plugin on quill` and `vau plugin allow quill`).
3. A **Posts** dashboard appears in `Dashboards/`.

## How posts are stored

One file per post in `Posts/`, named `<YYYY-MM-DD> <title>.md`:

```markdown
---
type: post
date: 2026-12-03
title: Why I keep a diary
tags:
  - writing
---

Because memory lies, and a diary doesn't.
```

- The title may be left out; the file is then named by the body's first line. A post can be only media.
- Media goes in the body as embeds: the vault's files as `![[Photo.jpg]]`, the web's as `![](https://...)`.
- `pinned: true` keeps a post at the top of the feed. To take one off the feed, archive it (`vau archive <path>`).
- The folder is a setting (**Folder**, default `Posts`).

## The posts block

Put a feed in any page:

````markdown
```block-posts
limit: 10
tag: travel
compose: false
```
````

| Option    | Default | What it does                                  |
| --------- | ------- | --------------------------------------------- |
| `limit`   | `10`    | how many posts to show (1 to 100)             |
| `tag`     |         | only posts with this tag                      |
| `compose` | `true`  | show a box to write a new post above the feed |

## Command line

```
vau quill "Why I keep a diary" --body "Because memory lies."
vau quill "Weekend in Solo" --body "..." --tags travel,family
vau quill list --tag travel --limit 10
vau quill list --search diary
```

Agents get the same as `quill.add` and `quill.list` (MCP: `add_post`, `list_posts`).

## Privacy

Quill reads and writes only your posts folder and the vault's attachment folder. It makes no network requests, runs
no shell commands and touches nothing outside the vault. (A web embed like `![](https://...)` in a post is loaded by
the app, as in any note.)

## License

[MIT](LICENSE)
