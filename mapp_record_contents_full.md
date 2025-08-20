# Mapp Record Contents

| Section      | Object                     | Key for Object                           | Description                                                                          |
|--------------|----------------------------|-------------------------------------------|--------------------------------------------------------------------------------------|
| Basic        | Tracking Request Id        | `id`                                      | Unique identifier of the tracking event. |
| Basic        | Tracking Timestamp         | `timestamp`                               | The instant when our pixel/SDK tracked the event (ISO 8601 with offset). |
| Basic        | Referrer URL               | `referrerUrl`                             | The referrer URL of the tracked event; complete or domain depending on context. |
| Basic        | Request URL                | `requestUrl`                              | The request URL of the tracked event. |
| Basic        | Tracking Request Query URL | `trackUrlQueryString`                     | The query string of the tracked URL. |
| Meta         | Ingestion timestamp        | `eventMetadata.ingestionTimestamp`        | UTC timestamp when the event was accepted by the tracking server. |
| Meta         | Tracking server ID         | `eventMetadata.source`                    | Server ID where the request was initially received. |
| Meta         | Version of event schema    | `eventMetadata.version`                   | The version of the event schema. |
| Meta         | Detected tracking context  | `processingMetadata.detectedContext`      | Type of event: Page, Action, Heatmap, or Unknown. |
| Account      | Track ID                   | `account.id`                              | Your customer account identification. |
| User         | User Id (URM Visitor Id)   | `user.id`                                 | Unique visitor ID from device or customer. |
| User         | User First Visit Timestamp | `user.timestamp`                          | When the user data was tracked (ISO 8601 with offset). |
| User         | Customer Id ("cd")         | `user.customerId`                         | Customized identifier for the tracked customer. |
| User         | Global User Id             | `user.guid`                               | Unique identifier if using Mapp's Cross‑Device Bridge. |
| User         | Text Categories            | `user.categories.textValues`              | Textual categories for the user. |
| User         | Numeric Categories         | `user.categories.numericValues`           | Numeric categories for the user. |
| Session      | Session Id                 | `session.id`                              | Identifier of the session. |
| Session      | Session beginning timestamp| `session.startTimestamp`                  | When the session started. |
| Session      | Session (Text) Parameters  | `session.parameters.textValues`           | Text parameters for the session. |
| Session      | Session (Numeric) Parameters | `session.parameters.numericValues`        | Numeric parameters for the session. |
| Session      | Request sequence number    | `session.requestSequenceNumber`           | Position of the request in the session. |
| Page         | Page (Request) Id          | `page.id`                                 | Identifier of the tracked content. |
| Page         | Page Ranking               | `page.pageOrder`                          | Sequence order of page views in the visit. |
| Page         | Page Timestamp             | `page.startTimestamp`                     | When the page was tracked. |
| Page         | Page name (content id)     | `page.name`                               | Name of the page. |
| Page         | Page URL                   | `page.url`                                | URL of the page. |
| Page         | Page (Text) Categories     | `page.categories.textValues`              | Categories for the page. |
| Page         | Page (Text) Parameters     | `page.parameters.textValues`              | Text parameters for the page. |
| Page         | Page (Numeric) Parameters  | `page.parameters.numericValues`           | Numeric parameters for the page. |
| Page         | Internal search phrase     | `page.internalSearchPhrase`               | Search phrase used on-site. |
| Page         | External search phrase     | `page.externalSearchPhrase`               | Search phrase from external engines. |
| Basket       | Basket Status              | `basket.status`                           | Status: Add, Conf, View, List. |
| Basket       | Basket Item Quantity       | `basket.items[X].quantity`                | Quantity of items in basket. |
| Basket       | Basket Item Price          | `basket.items[X].price`                   | Unit price of basket item. |
| Basket       | Basket Item Product        | `basket.items[X].product`                 | Product information object. |
| Basket       | Product Name               | `basket.items[X].product.name`            | Name of product. |
| Basket       | Product URL                | `basket.items[X].product.url`             | URL of product. |
| Basket       | Product (Text) Categories  | `basket.items[X].product.categories.textValues` | Text categories for product. |
| Basket       | Product (Text) Parameters  | `basket.items[X].product.parameters.textValues` | Product text parameters. |
| Basket       | Product (Numeric) Parameters | `basket.items[X].product.parameters.numericValues` | Product numeric parameters. |
| Order        | Order Id                   | `order.id`                                | Identifier of the associated order. |
| Order        | Order Value                | `order.value`                             | Total order value. |
| Order        | Order Currency             | `order.currency`                          | Currency of the order. |
| Campaign     | Campaign Name              | `campaign.name`                           | Name of the campaign. |
| Campaign     | Campaign Keyword           | `campaign.keyword`                        | Campaign keyword. |
| Campaign     | Website Goal Id            | `campaign.websiteGoalId`                  | ID of the website goal reached. |
| Campaign     | Campaign Track Type        | `campaign.campaignTrackType`              | Type: View, Engagement, Click, WebsiteGoal. |
