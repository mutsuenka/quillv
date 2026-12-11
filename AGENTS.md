## Posts (`Posts/<YYYY-MM-DD> <title>.md`)
One file per post: a title and a body, longer than a passing thought (those are chirps, in the daily notes).

```
---
type: post
date: 2026-12-03
title: Why I keep a diary
tags:
  - writing
---

Because memory lies, and a diary doesn't.
```

- Write one with `quill.add` (`vau quill "Title" --body "..."`); #tags in the body are added to `tags`. The title may be
  left out; the file is then named by the body's first line.
- Media goes in the body as embeds: the vault's files as `![[Photo.jpg]]` (images, audio, video, PDFs: whatever the
  app shows) and the web's as `![](https://...)`. A post can be only media, with no title.
- `pinned: true` keeps a post at the top of the feed. To take one off the feed, archive it (`vau archive <path>`).
- The feed block: a fence ```` ```block-posts ```` with options inside as YAML (`limit: 10`, `tag: travel`,
  `compose: false` to leave out the box for writing one), closed by ```` ``` ````.
