# Evidence-led reliability, security and modernization case library

**Status:** V0.2 design/teaching cases; source review 2026-11-18. This is not an incident-response bulletin and provides no operational assurance. It intentionally separates the incident facts, uncertainties, transferable engineering mechanisms and simulation ideas.

## Case R-01 — Microsoft 365 / Exchange Online connectivity disruption (Nov 12–13, 2026)

**Verified observations:** Microsoft service-health material mirrored under incident `EX1550543` and linked `MO1550821` describes Exchange Online mailbox connectivity failures beginning November 12, continuing into November 13, with impacts across connection methods and dependent Microsoft 365 functions. Reported recovery involved redirecting and throttling traffic, restarting and repairing unresponsive servers, reverting a recent network configuration change and adding capacity. AP reported (Nov 12–13, 2026) broad Outlook/Microsoft 365 disruptions, beginning November 12, that affected businesses and some government operations. The preliminary incident explanations and mirrored status updates must not be mistaken for independent postmortem proof of a complete final root cause.

**Sources:**
- Microsoft service-health mirror (timeline and incident ID): https://www.cloudadminhub.com/microsoft-365-service-health/ex1550543/
- AP report, Nov 13, 2026 (syndicated copy): https://www.adn.com/business-economy/2026/11/13/microsoft-reports-progress-in-reviving-email-and-other-services-during-global-outage/
- Microsoft's preliminary post-incident report for EX1550543/MO1550821 is dated 2026-11-15 and explicitly preliminary; the authoritative copy is in the Microsoft 365 admin center under Service health, and a final report is due within five business days of resolution. Do not base normative cause claims on it before confirming the final report.

**What is NOT established:** The outage was not a PHP vulnerability incident. Nothing supplied here proves a particular enterprise's M365 dependency graph or the full final root cause. We are not claiming SideFX prevented or could have prevented this incident.

**Principal learning problem:** A downstream customer-support product relies on hosted mail for delivery and as part of its workflow. When mail is degraded, the product must still admit customer requests, acknowledge them truthfully, queue bounded notifications, preserve idempotency, and expose the degraded state without pretending messages were sent.

**Scenario:**
```
Given a customer request is valid while the notification provider is unavailable
When the request is accepted under the declared admission contract
Then the customer has an attributable accepted request and a truthful delivery-pending status
```

**Required design decisions:**
- Identify the **user-centered** experience that can remain available and the portion that cannot.
- Draw dependency graph: interactive UI, request admission, persisted intent, mail integration, result observation, retry processor, alternative channel (only if authorized).
- Classify business effect and retry semantics; distinguish queued vs delivered.
- Define SLIs: successful customer request admission, accurate pending-state visibility, confirmed delivery latency by channel. Choose an SLO only with a product/business owner and workload data.
- Establish backpressure, queue limits, idempotency, duplicate-handling, expired intent and the recovery drain rate.
- Rehearse provider outage, late confirmation, partial recovery and a full queue.
- Separate health of the HTTP process from the health of the complete customer promise.

**Evidence to submit:** topology + contract + fault matrix + measured/simulated SLI with evidence type and window + a bounded recovery drill. **Reject:** “The API returned 200 so delivery succeeded.”

## Case S-01 — PHP2Shell critical vulnerability disclosure (Oct 21, 2026)

**Verified observations:** CISA issued an October 21, 2026 warning about PHP vulnerabilities `CVE-2026-109618` and `CVE-2026-109619`, advising inventory, rapid patching and exposure reduction. CISA's bulletin explicitly said *it had not observed exploitation as of that publication*. Later reports differ by observation window: security vendors including Amazon and Cloudflare reported exploitation attempts, some before the October 21 fixes, which they tagged unsuccessful; a researcher reported successful in-the-wild exploitation against honeypots over the weekend of October 24–25; CISA added both CVEs to its Known Exploited Vulnerabilities catalog on October 26, 2026; NHS England updated CC-4875 on October 29 to record exploitation. Do not merge these different observation windows into one unqualified claim.

**Sources:**
- CISA public bulletin, 2026-10-21: https://content.govdelivery.com/accounts/USDHSCISA/bulletins/42ff5ac
- Microsoft Azure Network Security Blog post (upgrade guidance and Azure WAF mitigations), 2026-10-21, updated 2026-11-04: https://techcommunity.microsoft.com/blog/azurenetworksecurityblog/addressing-php2shell-cve-2026-109618-and-cve-2026-109619-upgrade-guidance-and-az/4566623
- CISA KEV addition, 2026-10-26: https://www.cisa.gov/news-events/alerts/2026/10/26/cisa-adds-two-known-exploited-vulnerabilities-catalog
- BleepingComputer, 2026-10-27: https://bleepingcomputer.com/news/security/cisa-confirms-php2shell-vulnerabilities-now-exploited-in-attacks
- NHS England security alert and later update: https://digital.nhs.uk/cyber-alerts/2026/cc-4875
- NIST SSDF SP 800-218: https://csrc.nist.gov/pubs/sp/800/218/final

**What is NOT established:** The existence of a PHP vulnerability does not prove exploitation at any particular airline, federal agency or Microsoft 365 service. The course will not fabricate victim identities or impacts. This is a security-engineering response case, not an attribution exercise.

**Principal learning problem:** An enterprise has dozens of product teams with PHP embedded in hosted vendor apps, legacy web portals and untracked local services. How can the enterprise know its exposure and patch it without requiring each team to reinvent its incident plan?

**Scenario:**
```
Given a critical library/runtime vulnerability advisory and an attributable asset inventory
When the organization's remediation policy classifies affected services
Then every in-scope service has an owned patch/containment disposition and a verifiable follow-up
```

**Required design decisions:**
- Establish a *runtime and dependency inventory* with accountable service/product ownership and a source/revision timestamp; unknown coverage is reported as unknown.
- Verify impact by runtime version and deploy mode, not just the presence of `.php` files or dependency text.
- Prioritize externally exposed endpoints and sensitive assets using admitted risk context; separate patch eligibility from blast radius and restoration obligations.
- Use reproducible build, SBOM, staging contract checks, canary where suitable, rollback/roll-forward policy, and a documented urgent patch exception.
- Expose security exceptions with expirations, owners and compensating controls; a WAF is not the same as a patched runtime.
- Preserve platform-team ownership for common scanning/patch mechanics while keeping each domain responsible for its actual use and data exposure.

**Evidence to submit:** inventory coverage with denominators, fixed-version proof, deployment/restart verification, vulnerability response time, rollback plan and residual-risk register. **Reject:** “We ran `composer update` so every exposure is fixed.”

## Case R-02 — CrowdStrike channel content update failure (Jul 19, 2024)

**Verified observations:** CrowdStrike reported that its July 19, 2024 Rapid Response Content configuration update caused Windows host crashes; its July 24 preliminary review and August 6 RCA describe the event and improvement measures. This is a deployed-content assurance and blast-radius case. It is not a PHP exploit.

**Sources:**
- CrowdStrike preliminary report: https://www.crowdstrike.com/en-us/blog/falcon-content-update-preliminary-post-incident-report/
- CrowdStrike RCA publication notice: https://www.crowdstrike.com/en-us/blog/channel-file-291-rca-available/
- Google SRE Workbook on safe canarying: https://sre.google/workbook/canarying-releases/

**Principal learning problem:** A config-like change in a widely deployed infrastructure component can propagate before its failure mode is visible. How do we design safety around configuration and policy updates with the same discipline used for code releases?

**Scenario:**
```
Given a candidate change capable of affecting a broad fleet
When it is qualified for progressive rollout
Then blast radius is bounded and rollback/repair can be initiated from observed divergence
```

**Required design decisions:**
- Separate source configuration, generated data, executable mechanics and deployment mechanism.
- Validate content/schema and *consumer behavior* under representative workloads and fault injections.
- Use progressive rollout partitions, independent observation, explicit abort thresholds, phased rollback/forward and recovery for non-self-healing nodes.
- Prove the recovery from an actually unusable endpoint, not merely a successful update API response.
- Track third-party software and policy blast radius through clear supplier/service ownership.

**Evidence to submit:** test vectors, canary thresholds, aborted-path testimony, partition coverage, an actual restoration rehearsal in an isolated test environment, and an honest unresolved-risk record.

## Case M-01 — Hypothetical composite: legacy PHP portal + Spring consumer + payments

**NOT A REAL INCIDENT.** This is an invented case to exercise the engineering principles above without disclosing or attributing behavior to any actual organization.

**Initial conditions:** A PHP customer portal owns login, account history and several payment-related changes. A Spring Boot consumer provides new customer interactions. A central identity service exists, but ownership of settlement states and audit evidence remains unclear. Product teams wait for quarterly infrastructure releases and manually reconcile two data shapes.

**Modernization obligation:** Change one account-history read path to an independent implementation *without changing the consumer-facing semantic promise or losing security, consistency or audit correctness*.

**Two candidates to compare:**
1. Big-bang rewrite of all customer/account/payment services into new microservices, followed by a cutover.
2. Read-path seam first: characterize behavior, define consumer contract, insert an anti-corruption adapter where needed, shadow only authorized reads, compare outputs, canary route traffic, and retain reversible original read until evidence qualifies substitution.

The exercise must **not** automatically score candidate 2 as correct for every circumstance. It wins only if its measured complexity, risk, compliance, security and economics are favorable under declared constraints. A security-urgent component may justify faster replacement or isolation, which is a separate decision from the account-history read seam.

**Exit evidence:** demonstrated contract parity on representative and adversarial fixtures; complete security ownership; shadow-read comparison (no unapproved duplicate effect); known data-of-record; rollback within declared objective; documented costs, cross-team dependencies and residual risk.

## External engineering standards and definitions

- NIST SSDF, SP 800-218 (2022): https://csrc.nist.gov/pubs/sp/800/218/final
- NIST incident response, SP 800-61 Rev.3 (2025): https://csrc.nist.gov/pubs/sp/800/61/r3/final
- Google SRE Workbook SLO/error budget: https://sre.google/workbook/error-budget-policy/
- Google SRE canary release practices: https://sre.google/workbook/canarying-releases/
- DORA five software-delivery performance measures (2026): https://dora.dev/guides/dora-metrics/
- Spring transaction proxy semantics: https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html

## Case curation rules

1. Every case carries dated event facts, source URLs, last-reviewed date, and uncertainty notes.
2. Every **hypothetical** scenario visibly says hypothetical; every **simulated** result says simulated; every runtime/production proof requires a real receipt.
3. An outage's presence is never proof of the preferred architectural intervention; learners must identify which failure modes a candidate can and cannot address.
4. Every case must name a downstream consumer journey and the user-visible failure, not only infrastructure symptoms.
5. The course must preserve counterevidence and allow the correct answer to be “insufficient evidence to select a solution.”
6. Whenever a source changes, re-pin and review; never silently rewrite learner history.
