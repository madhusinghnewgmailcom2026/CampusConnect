# F38–F41 Language, Loading, Tour and Accessibility
- F38: Language toggle switches English/Hindi using i18n/en.json and i18n/hi.json; language is stored locally.
- F39: Loading skeletons display while ticket data loads; existing toast notifications remain in use.
- F40: Shepherd.js guided tour starts for first-time users and can be restarted using Tour.
- F41: Skip link, focus-visible outlines, reduced-motion support and improved labels are added.
Test: refresh as a new browser session, complete tour, switch Hindi/English, reload to confirm preference persists, navigate using keyboard Tab, and watch skeletons while tickets load.
