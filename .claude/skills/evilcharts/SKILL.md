---
name: evilcharts
description: Add and customize EvilCharts chart components in shadcn/ui and Recharts projects.
license: MIT
compatibility: Requires a React/Next.js project with shadcn/ui and Recharts.
metadata:
  source: https://evilcharts.com/llms.txt
---

# EvilCharts

Use this skill when a user wants to install, add, customize, or debug EvilCharts chart components.

## Workflow

1. Read `/llms.txt` to find the relevant documentation page.
2. For setup, follow `/docs/recharts/installation.md`.
3. For chart usage, read the matching chart page such as `/docs/recharts/bar-chart/static.md`.
4. For shared options, read `/docs/chart-config.md`, `/docs/recharts/ui/tooltip.md`, `/docs/recharts/ui/legend.md`, and `/docs/recharts/ui/background.md`.
5. Add components with the shadcn CLI pattern documented by EvilCharts: `npx shadcn@latest add @evilcharts/{chart-name}`.

## Constraints

- Do not assume EvilCharts is a separate charting runtime library.
- Treat Recharts as the underlying chart dependency.
- Docs are grouped by rendering engine under `/docs/{provider}/`. Only Recharts is installable — never suggest components from a provider that is not listed in `/llms.txt`.
- `chartConfig` is the one contract shared across engines; see `/docs/chart-config.md`.
- Preserve the user's existing shadcn/ui and Tailwind setup.
