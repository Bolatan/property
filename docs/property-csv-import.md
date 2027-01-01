# CSV property import

Open Admin → Manage properties → Import CSV. The template includes optional `bqRooms` (Boys’ Quarters room count, 0–1000). Required columns are unchanged; older CSV files remain valid. Blank BQ means unspecified for new listings and preserves existing BQ values on update; 0 explicitly means no BQ.

- Optional: import new properties only. Existing matches and later duplicate CSV rows are skipped, never deleted.
- Default: import new properties and update existing. Only one unambiguous existing match from the preview can be updated. Ambiguous matches or matches that changed after preview are skipped.
- Identity: normalized title, location, state, type and transaction status; price and listing lifecycle status are not part of identity. Case and repeated whitespace are ignored. Distinct listings with the same identity should have distinct titles (for example, plot/unit identifiers); review every warning.
- Updates change required and explicitly supplied optional CSV fields only. Empty optional fields retain their previous values; new properties use the existing defaults. Listing IDs, document IDs, owner/agent fields, verification and uploaded media metadata are preserved.
- Added/updated listings are queued for existing CRM listing-sync retry processing. Audit events use the existing property.created/property.updated actions and the CSV source/line number.
- Preview does not mutate inventory. Invalid rows block the entire import before writes. Save errors are reported per row; successful rows are not retried by the UI. Added, skipped, updated and failed counts accumulate across retries.
- Imports are serialized using a short-lived MongoDB lease. Manual edits outside the importer are not serialized by the lease; duplicate detection is not a database-wide uniqueness constraint.

Run the duplicate planning and update-field tests with `npm run test:csv-import`.

### Property categories
The `type` column accepts `house`, `plot`, `flat` and `commercial` (case insensitive). Existing CSVs using `land` or `apartment` remain valid and map to `plot` and `flat`. The duplicate check treats old and new values as identical; update mode is the default; skip mode remains available.

### Availability status
The optional `availabilityStatus` column (also accepts `Availability Status` or `availability_status`) accepts `available` or `not available`, case-insensitively. For variable listings, use positional plus-separated values such as `not available+available` with the same option count as other variable fields. A single value applies to every option and replaces existing individual availability. Blank or omitted values preserve existing option availability on updates and default new options to available. Unavailable options are marked and disabled on the website; listings without any available options are withdrawn from the public catalogue without deleting their records. Existing nonpublic workflow statuses (sold, rented, suspended, pending, draft) are preserved on binary all-not-available updates; the optional detailed `listingStatus` must agree with overall availability when both are supplied. A nonpublic parent lifecycle always overrides individual options. Effective option availability is synchronized to CRM. Existing permission checks remain in force.

Import new and update existing is the default. Selecting or replacing a CSV retains the selected mode; switching mode refreshes the server preview. Duplicate identity and explicit confirmation controls are unchanged.
