# Only allowlisted fields leave the importer

The importer copies into the shared data model only the fields that some feature needs. Everything else in the export (HIV status, IP addresses, device IDs, push tokens, profile text, other people's saved phrases) is dropped at the boundary and never reaches analysis, display or memory beyond the import. Adding a field is a deliberate change to the allowlist, not a side effect of reading more of the file.
