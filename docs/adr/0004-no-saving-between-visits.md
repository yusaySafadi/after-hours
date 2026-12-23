# Nothing is saved between visits

After Hours keeps the analysed export only in the open tab's memory. Closing the tab removes it, and each visit imports again, which takes seconds. Saving locally (IndexedDB) would be convenient for returning users, but it would leave a second copy of special-category data on a possibly shared device, and it would need delete and storage-limit handling. We may revisit this as an explicit opt-in.
