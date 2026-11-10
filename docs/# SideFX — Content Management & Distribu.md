# SideFX — Content Management & Distribution Requirements

## Objective

Establish a first-class content management and publishing system within the existing SideFX website to create, manage, publish, and distribute educational and technical content.

**Primary editorial theme:** *Close the Loop. Open the Mind.*

The platform must support ongoing publication without requiring source-code changes or application deployments for routine content updates.

## 1. Content Management

- Create, edit, save, preview, publish, update, unpublish, and archive content.
- Support drafts and publication scheduling.
- Manage articles, blog posts, categories, tags, authors, images, and media.
- Provide an authenticated administrative publishing interface.
- Persist content independently of application source code.
- Support publication history and revisions.

## 2. Public Website Experience

- Dedicated **Blog / Articles** section with searchable listings.
- Individual article pages with permanent, shareable URLs.
- Rich formatting for text, diagrams, code examples, and technical content.
- Related articles and topic-based navigation.
- Responsive reading experience across desktop and mobile.
- Clear publication dates, authorship, and content organization.

## 3. YouTube Integration

- Associate one or more YouTube videos with articles.
- Embed videos directly within relevant content pages.
- Include links to the original YouTube videos and channel.
- Support video thumbnails, descriptions, and associated topics.
- Provide a discoverable **Videos** section linking videos to related articles.

## 4. Content Discovery & Distribution

- Search-engine metadata, canonical URLs, and structured article data.
- Social-sharing previews and shareable links.
- RSS/Atom content feed.
- Support distribution through LinkedIn, Toptal community channels, Slack, and other professional networks.
- Allow readers to move easily between articles, videos, and related content.

External channel posting is initially a manual distribution workflow; automated publishing integrations can be added separately.

## 5. Architectural Requirements

- Content is variable, data-managed state—not hardcoded within application components.
- Publishing behavior is governed by stable contracts and validation.
- Editorial changes do not require changes to the website's foundational runtime.
- Public content delivery and administrative publishing have explicit security and authorization boundaries.
- The content system integrates with the existing website without disrupting its existing capabilities.

## 6. Implementation Acceptance Criteria

The initial implementation is complete when an authorized editor can:

1. Create and preview an article through the website's content-management interface.
2. Publish it and receive a permanent public URL.
3. Embed or link a related YouTube video.
4. Assign topics, images, and search/social metadata.
5. Share the published URL through professional networks.
6. Update or unpublish the article without changing application code or redeploying the website.

**The core deliverable is a functioning publishing lifecycle, not merely a blog design or static content templates.**