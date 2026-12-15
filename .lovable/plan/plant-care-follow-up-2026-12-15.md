# Plant-care follow-up

Add a one-click fertilizing action to the existing garden inventory, matching the current watering workflow.

## What changes
- Add a `fertilizePlant` garden action that records today's date for that plant and completes only due, unfinished fertilizer tasks associated with it.
- Show a Fertilize action beside Water in plant rows, disable it after fertilizing that plant today, and confirm the saved action.
- Add focused tests for date recording and task matching/completion; preserve per-plant persistence and all unrelated tasks.

## Technical details
- Reuse the existing garden context and per-row Supabase/local repository saves; no schema changes.
- Keep task matching aligned with the existing plant-linked or plant-name task conventions.
