# Report charts

Presentation only. Do not change how diaries, approvals, or project status are saved.

## Files

- Create `src/lib/construction/chart-series.ts` and `chart-series.test.ts`.
- Create `src/components/ui/charts.tsx` for the shared bar and split chart.
- Update `SystemBoard.tsx` to show company progress from data the overview already returns.
- Update `ProjectReport.tsx` to chart work lines, issues, and task status already loaded.
- Add `labour_count` to the diary read used by the report, summed per day. Do not change diary POST.

## Colors

Plan and empty: `#E2E8F0`. Doing: `#EA580C`. Done: `#0F766E`. Late or issue: `#D97706`. Text: `#0F172A`. Font stays Inter.

## Done when

Charts render from existing numbers. Diary save, export, and close project stay as they are. `npm test` and `tsc` pass.
