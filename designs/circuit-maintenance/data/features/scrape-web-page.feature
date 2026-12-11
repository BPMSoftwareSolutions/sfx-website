@capability:scrape-web-page
Feature: Scrape web page
  As caller
  I want Scrape any https web page - fetch it through the governed HTTPS exchange under the scraper's own User-Agent and answer the HTTP status, content type, redirect location, title, readable text, links and response hash, with the credential binding the exchange consumed
  So that Scrape any https web page - fetch it through the governed HTTPS exchange under the scraper's own User-Agent and answer the HTTP status, content type, redirect location, title, readable text, links and response hash, with the credential binding the exchange consumed

  web-page.v1 with the status (SCRAPED or NOT_SCRAPED), the URL, HTTP status, content type, location, title, text, links, response hash and credential binding

  Background:
    Given the input scrape-web-page-request.v1
      | field | type   | what it is | schema |
      | url   | string |            |        |
    When the page is fetched through the governed exchange and its content is extracted
    Then it ends at one of its outcomes in web-page.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step     | provider                            | kind      | takes | spec | what it is asked for |
      | prepare  | sda-declared-read-graph-provider.v1 | statement |       |      |                      |
      | exchange | http-exchange                       | platform  |       |      |                      |
      | extract  | sda-declared-read-graph-provider.v1 | statement |       |      |                      |

  @scenario:scrape-web-page
  Scenario: Scrape web page
    Given an https URL and the scraper User-Agent in the vault
    When the page is fetched through the governed exchange and its content is extracted
    Then the page's status, title, text and links, or the explicit failure with its credential binding
