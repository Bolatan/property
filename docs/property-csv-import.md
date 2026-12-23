# CSV property import

Open Admin → Manage properties → Import CSV. The template includes optional `bqRooms` (Boys’ Quarters room count, 0–1000). Required columns are unchanged; older CSV files remain valid. Blank BQ means unspecified for new listings and preserves existing BQ values on update; 0 explicitly means no BQ.

- Default: import new properties only. Existing matches and later duplicate CSV rows are skipped, never deleted.
- Optional: import new properties and update existing. Only one unambiguous existing match from the preview can be updated. Ambiguous matches or matches that changed after preview are skipped.
- Identity: normalized title, location, state, type and transaction status; price and listing lifecycle status are not part of identity. Case and repeated whitespace are ignored. Distinct listings with the same identity should have distinct titles (for example, plot/unit identifiers); review every warning.
- Updates change required and explicitly supplied optional CSV fields only. Empty optional fields retain their previous values; new properties use the existing defaults. Listing IDs, document IDs, owner/agent fields, verification and uploaded media metadata are preserved.
- Added/updated listings are queued for existing CRM listing-sync retry processing. Audit events use the existing property.created/property.updated actions and the CSV source/line number.
- Preview does not mutate inventory. Invalid rows block the entire import before writes. Save errors are reported per row; successful rows are not retried by the UI. Added, skipped, updated and failed counts accumulate across retries.
- Imports are serialized using a short-lived MongoDB lease. Manual edits outside the importer are not serialized by the lease; duplicate detection is not a database-wide uniqueness constraint.

Run the duplicate planning and update-field tests with `npm run test:csv-import`.

### Property categories
The `type` column accepts `house`, `plot`, `flat` and `commercial` (case insensitive). Existing CSVs using `land` or `apartment` remain valid and map to `plot` and `flat`. The duplicate check treats old and new values as identical; the default skip mode and explicit update mode are unchanged.
