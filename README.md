# shreyas

Source for my personal portfolio at [shrysxs.vercel.app](https://shrysxs.vercel.app). It is a Next.js site with a profile page, projects, experience, hackathons and awards, an MDX blog, and machine-readable endpoints (RSS, vCard, `llms.txt`) so the same content can be read by people, feed readers and LLMs.

## Features

- Profile sections: about, experience, projects, hackathons, awards, certifications, tech stack
- MDX blog with syntax-highlighted code
- Generated Open Graph images (`/og`)
- RSS feed (`/rss`), vCard download (`/vcard`), sitemap and robots
- `llms.txt` and `llms-full.txt` plus Markdown versions of each profile section
- Light and dark themes, command palette search
- Vercel Analytics and Speed Insights

## Stack

- Next.js 15 (App Router, Turbopack), React 19, TypeScript
- Tailwind CSS v4, Radix UI, Motion
- next-mdx-remote, fumadocs-core
- pnpm

## Run locally

```bash
pnpm install
cp .env.example .env.local   # fill in values, see DEVELOPMENT.md
pnpm dev                     # http://localhost:1408
```

See [DEVELOPMENT.md](DEVELOPMENT.md) for the full setup.

## Credits

Design and architecture are based on [ncdai/chanhdai.com](https://github.com/ncdai/chanhdai.com) by Chanh Dai (MIT). Content and customizations are my own.

## License

MIT, see [LICENSE](LICENSE).
