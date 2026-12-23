# State and LGA filtering

The public catalogue offers dependent Nigerian State and Local Government Area (LGA) selectors. The directory includes 36 states and FCT, with 774 local government/area councils. A state change clears the LGA selection. The selected filters combine with the existing search and type parameters. Existing state/area navigation URLs remain supported.

A property may optionally store a validated `lga` field. Administrators and owners can select it with the state when entering a property; CSV imports accept an optional `lga` column. Old CSV files and records remain compatible. A blank CSV LGA does not overwrite an existing value. Existing location text is preserved; if it is exactly an LGA name (optionally followed by its state), it may be recognized for filtering, otherwise administrators must confirm the LGA. Records without an identified LGA remain visible in state and keyword searches.

LGA is website-only: the existing signed CRM snapshot fields, identifiers, revision handling, CSV duplicate identity and CRM receiver are unchanged. Normal property edits/imports still follow the existing sync workflow.

Directory references: Nigeria Constitution First Schedule (https://placng.org/i/wp-content/uploads/2023/05/Constitution-of-the-Federal-Republic-of-Nigeria-2023.pdf), and factual names cross-referenced with nigerian-states-and-lgas version 1.0.8 (https://github.com/lordcsd/Nigerian-states-and-lgas, ISC). Common spellings are normalized.
