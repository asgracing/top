# News Content

This folder is the source of truth for main-site news and notifications.

Current frontend behavior:
- Reads `./news-content/news.json` directly from the site repository
- Does not depend on `/top-data/news.json`

Recommended structure:
- `news.json` for records
- `images/<slug>/thumb.*` for bell/modal thumbnails
- `images/<slug>/cover.*` for full article covers

Suggested JSON fields per item:
- `id`
- `slug`
- `title`
- `summary`
- `body`
- `thumbnail_url`
- `cover_image_url`
- `image_alt`
- `published_at`
- `expires_at`
- `kind`
- `priority`
- `is_pinned`
- `thumbnail_url_en` and `cover_image_url_en` for translated artwork
- `banner_until` to show a welcome card until this exclusive timestamp. The article can stay published after the card ends.
- `banner_title` and `banner_text` for the greeting. Use a local image in `/news-content/images/`.

The welcome card records its first display per driver profile or guest in browser storage.
Opening the article directly also skips the card. Closing the card leaves the bell unread.

The frontend does not auto-translate article content. Titles and body text are rendered exactly as written in JSON.
