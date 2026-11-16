# Retirement and private wealth integration workshop implementation strategy

**Version:** 2. **Date:** 2026-11-16. **Owner:** Sidney Jones. **Status:** researched implementation proposal; course delivery and qualification are future work.

**Version 2** integrates the analysis and domain atlas the owner supplied on 2026-11-16. It adds the three results one class can leave behind (section 1), the domain's own language (section 3), substitution as the test of what an organization keeps (section 5), what each observation establishes and a worked fixture (section 6), the views the domain can be read through (section 7) and how to read the two cycles (section 8). The vocabulary was checked against the sources linked beside it. Section numbers are the same as in version 1.

Build a practical engineering workshop around one fictional financial-services organization. Learners turn business workflows into integration requirements, mappings, technical designs and executable integration tests, then hand those artifacts to another engineering team. Start with synthetic data and inexpensive simulations. Introduce real cloud infrastructure and vendor environments only when a learning objective requires them.

Deliver one complete class and one small integration at a time. Use OV3 and the estate to author, execute, assess and progressively reuse the resulting capabilities under the existing flight foundation. The website presents lessons, authorized actions and verified evidence through generic primitives. Course identities, financial rules, vendor behavior and assessment logic remain estate declarations and provider behavior.

The same body of work is meant to develop the engineer, add reusable capability to the estate and produce evidence about the platform. Those are three results with three separate acceptance tests (section 1). The domain comes first: the industry's roles, each system's vocabulary and the words that mean different things in different systems (section 3) are learned before fixtures, contracts and screens are written in them.

This strategy defines the first curriculum, its implementation order, acceptance evidence and cost model. It does not authorize purchases, provision resources, publish an offering or certify a production financial integration.

## 1. Learning outcomes and initial scope

The intended audience is engineers and technical analysts with basic SQL, HTTP and JSON experience. Supply a short primer for learners who need it. Plan the complete core as nine classes of approximately two to three facilitated hours each, with independent exercises; validate that pacing in the pilot. Class length and cohort size are planning assumptions, not product limits.

By the end, a learner should be able to:

1. Discover the existing workflow, systems of record, owners, dependencies and exceptions before selecting technology.
2. Write measurable functional and nonfunctional integration requirements.
3. Produce field mappings that handle identity, money, time, missing values, effective dates and reconciliation.
4. Choose between synchronous APIs, asynchronous processing, SFTP batches and third-party financial services, explaining the tradeoffs.
5. Deliver an implementable technical design with interface contracts, authorization, failure behavior and operations ownership.
6. Prepare and execute system integration testing, organize business acceptance testing, and retain traceable evidence.
7. Hand the design and test package to an engineer who can implement or operate it without guessing unstated rules.

The first release needs a teachable discovery class, reusable artifact templates and a narrow simulated retirement contribution flow. A full learning-management system, three cloud deployments, all vendor connectors, production money movement and a certification program are outside that release.

Measure usefulness through work: independent completion, mapping defects found, unexplained reconciliation differences, handoff questions, instructor interventions, learner effort and measured delivery cost. Attendance and a successful HTTP response are not evidence of engineering competence.

### Three results, accepted separately

One class can leave three things behind. Each has its own acceptance, and none stands in for another.

| Result | What establishes it | What does not |
|---|---|---|
| An engineer gains transferable competence | They explain and adapt an integration, resolve its ambiguity and deliver a package that another engineer uses without the instructor (sections 4 and 9). | Attendance, a completed lab, or a passing score on a copied solution. |
| The estate gains reusable capability | A qualified revision is admitted, rediscovered and used by a later objective (section 8). | A working simulator, a drafted candidate or a catalogue entry. |
| SideFX gains evidence about its architecture | Actual executions show authority, contracts, isolation, assessment, evidence and reuse working together, for the scope that was tested. | A successful demonstration, or a claim wider than the cases that ran. |

The results reinforce each other and are reported separately. A learner can complete a useful assignment while an autonomous authoring connection is still open. A capability can be admitted while its lesson still needs work. A class can teach well while it costs too much to produce. State which of the three a delivery establishes, and leave the other two as they stand.

## 2. Research findings and vendor access strategy

The following official sources were checked on 2026-11-16. They establish integration patterns; they do not establish that this organization owns a tenant, connector license or training entitlement. Confirm the specific product, edition, version and authorized environment before a vendor-connected class.

| System | Relevant finding | Initial workshop treatment |
|---|---|---|
| CRM | Salesforce Bulk API 2.0 supports asynchronous ingestion and querying, including CSV-based jobs; Developer Edition is one supported edition. [Salesforce documentation](https://developer.salesforce.com/docs/platform/api-asynch/guide/bulk-api-2-0.html) | Use a neutral CRM simulator for households, contacts, advisors and service cases. A Salesforce exercise can later demonstrate actual job processing in an authorized development org. CRM does not own custody positions. |
| Oracle | Fusion Cloud Financials supports file-based imports from external systems and exposes REST resources. FBDI is a specific import process, not a synonym for an SFTP delivery. [FBDI guide](https://docs.oracle.com/en/cloud/saas/financials/26b/oefbf/financials-file-based-data-imports.html), [API guide](https://docs.oracle.com/en/cloud/saas/financials/26b/api.html) | Choose Fusion Financials as the teaching assumption; an E-Business Suite environment would need a different pack. Simulate journal import and its job/error outcomes first. File arrival, import acceptance and ledger posting are separate facts. |
| Workday | Public integration documentation distinguishes SOAP web services, REST and Reports as a Service, with EIB, connectors and Studio supporting different needs. [Workday integration guide](https://doc.workday.com/workday-education/en-us/course-manuals/security-for-administrators/integrations.html?toc=12) | Teach an HR/payroll export and effective-dated worker mapping. Preserve an XML/SOAP example; do not teach every Workday integration as REST. Actual tenant configuration is an advanced lab. |
| Iconixx | Its compensation product describes automatic CRM/HRIS transfers and connections involving Oracle and Workday. Public product material does not specify the interface contract for this class. [Iconixx Sales Compensation](https://iconixx.com/solutions/sales-compensation-management/) | Simulate advisor compensation events, adjustments, approvals and payout export. Obtain the authorized interface specification before claiming an Iconixx-compatible connector. |
| BlackLine | It offers an Open API platform; its developer terms require a hosted-service subscription. Its own training compares API and SFTP approaches. [Developer portal](https://developer.blackline.com/), [access terms](https://www.blackline.com/legal/api-terms-of-service/), [training outline](https://www.blackline.com/assets/blacklineu/abstract-spap-bscs.pdf) | Simulate reconciliation inputs, matching results and unresolved exceptions. Do not make a paid BlackLine tenant a prerequisite for the core course. |
| Retirement platform | The user has not named a recordkeeper or retirement product. Its eligibility, contribution and acknowledgment contracts therefore remain scenario choices. | Use a clearly fictional recordkeeper with a small published training contract. Keep employer plan contributions separate from private-wealth account activity. |
| Private wealth platform and Charles Schwab | Schwab Advisor Services documents custody-related APIs and daily data files. Availability varies by provider and workflow. [Schwab integration overview](https://advisorservices.schwab.com/managing-your-business/tech-integration/api-integration) | Use simulated account, position, transaction and cash feeds. Later verify the specific Advisor Services relationship and supported features. A retail trading API or an aggregator connection is not evidence of institutional custody integration. |
| Banking and aggregation | Plaid provides a free synthetic Sandbox, but it does not reproduce the full complexity of production institutions; some data and event behavior differs. [Plaid Sandbox](https://plaid.com/docs/sandbox/) | Offer Sandbox as an optional authentic API exercise. Keep aggregation/consent, payment initiation, settlement and reconciliation as distinct capabilities. Simulate money movement throughout the core course. |
| MuleSoft | API-led connectivity can use System, Process and Experience APIs without requiring every layer for every integration. Its SFTP connector supports polling and post-processing choices. [API patterns](https://blogs.mulesoft.com/api-integration/patterns/patterns-to-debunk-api-led-connectivity-myths/), [SFTP documentation](https://docs.mulesoft.com/sftp-connector/latest/sftp-on-new-file) | Teach the architecture and a mapping first; add an actual Mule/DataWeave implementation when a suitable environment is available. A generic HTTP simulator demonstrates the pattern, not MuleSoft execution or proficiency. |

Every lab declares its fidelity: **educational simulation**, **vendor sandbox**, or **authorized integration environment**. Record what is implemented and what is omitted. A real SFTP protocol exchange with synthetic records can coexist with a simulated retirement processor; label those boundaries separately.

Section 3 holds the words each of these systems uses, and the retirement industry's own terms, with the sources they were read from.

## 3. One fictional firm with distinct business workflows

Use a fictional organization, Harbor Retirement and Wealth, to give learners a continuous story. The organization name, population and business rules are curriculum data. All people, accounts, employers and balances are synthetic. Avoid production extracts, real customer identifiers and vendor payloads whose redistribution is restricted.

Teach three connected workflows without pretending they share one financial lifecycle:

| Workflow | Proposed path | Business question and reconciliation |
|---|---|---|
| Employer retirement contributions | HR/payroll export → integration → retirement recordkeeper; remittance confirmation → accounting → reconciliation | Were the intended participants credited once, and do accepted contributions, cash remittance and accounting entries agree? |
| Private wealth servicing | CRM household/advisor relationships → account onboarding/status; custodian position/transaction feeds → wealth reporting; bank aggregation → permitted cash view | Are identities linked correctly, are balances current for the stated as-of time, and can every exception be traced to its source? |
| Compensation and financial close | Eligible business events → Iconixx-like calculation/adjustment → approved payable or payroll export → Oracle-like ledger → BlackLine-like reconciliation | Can a payout, reversal and accounting balance be explained from the original business event and the applicable rule revision? |

Assign authority at field level. In the scenario, HR owns worker identity and employment dates; the recordkeeper owns participant posting status; the custodian owns positions and custody transactions; the bank owns cash settlement evidence; CRM owns servicing relationships; the ledger owns booked entries. Learners must identify conflicts instead of resolving them by whichever source arrived last.

Keep participant, employee, household, account and advisor identifiers distinct. Use an explicit crosswalk with provenance. A person's retirement participation does not imply a private-wealth account, and a CRM household is not a legal account owner.

Financial eligibility, contribution limits, fees and compensation rules are explicitly fictional, effective-dated teaching policies. A future jurisdiction-specific module requires subject-matter review and dated authoritative sources. The workshop teaches engineering controls, not financial advice or a claim of regulatory compliance.

### The domain's own language comes first

Harbor's three workflows belong to three business worlds: retirement and payroll, private wealth, and compensation and finance. Integration is a fourth vocabulary that connects them. The worlds overlap and do not share a language. A worker in an HR system, a participant at a recordkeeper and a client in a CRM can be one human being, and each system records a different relationship with that person. Words such as participant, eligibility, recordkeeper, household, custody, remittance and reconciliation name real relationships, responsibilities and movements of money. Learn them before choosing technology: a mapping written without them maps field names, not meaning.

The rest of this section is the domain atlas: the roles, the lifecycle states, one person's identities, each system's words and the words that collide. This strategy adopts the [boot-camp plan's word rules](boot-camp-plan.md#41-the-rule):

- **A thing carries its owner's word.** A Workday thing is named as Workday names it, a retirement plan's as the law and the industry name it, and a SideFX thing keeps SideFX's word. Whose word it is is said on first use.
- **A mapping finds the nearest thing; it is never an equivalence.** Worker to participant, household to account owner and file accepted to contribution posted are mappings with conditions. The conditions are usually the lesson.
- **An identifier never stands in for another.** This is the crosswalk rule above.
- **A vendor's or regulator's word is a dated fact.** The tables below say what was read on 2026-11-16 and where. Read it again before each cohort (section 12).
- **Real vocabulary, fictional rules.** The terms are the industry's. Harbor's eligibility conditions, limits, fees and schedules remain fictional teaching policy.

The retirement terms are United States terms for an employer-sponsored defined contribution plan such as a 401(k). They orient the learner. They are not a legal interpretation, and the subject-matter reviewer (section 12) confirms them before a class teaches them.

### Who does what in a retirement plan

These roles are often run together. They are different parties with different authority, and an integration that confuses them assigns a fact to the wrong owner. Sources, read on 2026-11-16: [ERISA section 3](https://www.law.cornell.edu/uscode/text/29/1002) (29 U.S.C. 1002, as published by Cornell's Legal Information Institute); the IRS's [retirement plan definitions](https://www.irs.gov/retirement-plans/plan-participant-employee/definitions); the DOL's [Meeting Your Fiduciary Responsibilities](https://www.dol.gov/agencies/ebsa/about-ebsa/our-activities/resource-center/publications/meeting-your-fiduciary-responsibilities) (September 2021); and the OCC Comptroller's Handbook booklet [Retirement Plan Products and Services](https://www.occ.gov/publications-and-resources/publications/comptrollers-handbook/files/retirement-plan-products-services/pub-ch-retirement-plan.pdf) (version 1.0, February 2014).

| Role | What the word means | Source |
|---|---|---|
| **Plan sponsor** | The employer, for a plan that a single employer establishes or maintains. | ERISA 3(16)(B) |
| **Plan administrator** | The person the plan document designates to run the plan; the plan sponsor when it designates no one. An outside firm that does administrative work is not the plan administrator unless the plan designates it. | ERISA 3(16)(A); IRS |
| **Named fiduciary** | At least one person or entity named in the written plan as having control over the plan's operation. Generally the plan administrator, and it appoints the trustee. | DOL; OCC |
| **Trustee** | Holds the plan's assets in trust, which ERISA generally requires. A trustee may manage the assets itself or, as a directed trustee, follow proper directions from the named fiduciary. | OCC; IRS |
| **Custodian** | Provides custody services: settlement, safekeeping, valuing the assets held and reporting transactions. Not a fiduciary unless it performs a fiduciary function. | OCC |
| **Recordkeeper** and **third-party administrator (TPA)** | Hired by the plan's fiduciaries to handle administration duties, run compliance testing and maintain participant account information. They act at the fiduciary's direction, and work with the trustee so that plan-level information reconciles with participant-level information. | OCC |
| **Participant** | An employee or former employee who is or may become eligible for a benefit from the plan. | ERISA 3(7); IRS |
| **Beneficiary** | A person the participant or the plan's terms designate, who is or may become entitled to a benefit. | ERISA 3(8) |
| **Payroll provider** | In the scenario, the HR and payroll system that calculates and withholds the deduction. Using one does not move the employer's duty to deposit what was withheld. | DOL |
| **Investment adviser** | Advises the plan on its investments, and is ordinarily one of the plan's fiduciaries. Not the wealth advisor who serves a household in the private-wealth workflow. | DOL |

A contribution crosses several parties' records, and each records a different fact: the employer's payroll withholds it, the employer deposits it to the plan's trust, the recordkeeper posts it to the participant's account, and the employer's ledger books it. The deposit is its own obligation with its own evidence. The DOL's booklet says participant contributions must be deposited as soon as they can reasonably be segregated from the company's assets, and no later than the 15th business day of the month after the payday. The allocation is another obligation. The OCC's handbook says: "Plan level totals must be reconciled with the individual participant accounts. Allocation errors at any level can be difficult and time consuming to correct." The lab's remittance and allocation cases (section 6) are small forms of those two obligations. Harbor's own deadlines and rules stay fictional.

The first slice simulates the payroll export, the recordkeeper's posting, a remittance record and a ledger extract. It does not simulate a trustee, a custodian or a TPA, and its fidelity statement says so (section 2).

### States a single status field hides

| State | What it means | Basis, read on 2026-11-16 |
|---|---|---|
| **Eligible** | May participate under the plan's rules. | A 401(k) plan may generally require no more than age 21 and one year of service, and the plan document can be less restrictive. [IRS, eligibility and participation](https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-eligibility-and-participation) |
| **Enrolled** | Participation is established, by the employee's election or by a default under automatic enrollment. | [IRS, automatic enrollment](https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-automatic-enrollment) |
| **Contributing** | An amount is being withheld and credited for the pay period. | Under automatic enrollment an employee can elect not to contribute, or to contribute a different amount (the same source). |
| **Vested** | Vesting means ownership: the percentage of the account the employee owns. | An employee's own salary deferrals are always 100% vested; employer contributions can vest on a schedule the plan document sets. [IRS, vesting](https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-vesting) |

An employee can be eligible and not enrolled, enrolled and contributing nothing, and fully vested in their own deferrals while partly vested in the employer's match. Give each state its own field, effective date and owning system. Employment, eligibility, enrollment, contribution posting, vesting and distribution (a payment of benefits out of the plan) are separate events on a participant's timeline, recorded by different systems.

Two kinds of money can move for one participant: an **elective deferral**, which the IRS defines as an amount contributed at the employee's election, and, where the plan provides one, an **employer match** under the plan's matching formula. They vest differently, so a contribution's type is part of its meaning (the `contribution_type` mapping of section 4).

### One person, several identities

Follow one synthetic employee, Maya, through the retirement workflow. Each step is a different system's record, in that system's own word.

| Step | System | Its word | What that system records |
|---|---|---|---|
| 1 | HR | A **worker** | Her worker identifier, hire date, employment status and organization, each change with its effective date |
| 2 | Payroll | A **deduction** | The amount calculated for one pay period from her election, her pay and the payroll rules |
| 3 | Recordkeeper | A **participant** | Her participant identity and the record-level outcome of each contribution instruction |
| 4 | Bank | A **remittance** | Cash that moved and settled for the employer's batch total, through its own payment process. Maya does not appear in it |
| 5 | Accounting | A **reconciliation** | Whether contribution, remittance and ledger records agree, and the reason for each difference |

No step establishes the next. The deduction does not establish the remittance, and the remittance does not say whose money it is. Section 6 states what each observation does establish.

Later, and separately, Maya may become a private-wealth client. A CRM would then record who serves her and which household she belongs to, and a custodian would hold her brokerage accounts. That is another set of identities and responsibilities, not the next step of her contribution workflow.

### Each system's words

These are entry points into each vendor's vocabulary, read from its own documentation on 2026-11-16. They do not say that a product is connected, licensed or selected (section 2).

| System | Words to recognize, as their owner uses them | Source read |
|---|---|---|
| **Workday** (HR and payroll) | **Worker**: "An employee or a contingent worker." **Effective date**: the date an event takes effect, such as a new hire's first work day. This strategy's reading: an event's effective date, the day it was entered and the payroll that first reflects it can be three different days. **Business process** and **staffing model** (job management or position management). For integration: an **integration system**, **Enterprise Interface Builder (EIB)**, **Workday Studio**, a **connector**, **Workday Web Services (WWS)** with its SOAP API, and a **Report-as-a-Service (RaaS)** custom report. | [Glossary](https://doc.workday.com/admin-guide/en-us/glossary/full-glossary-of-terms.html); [effective dates](https://doc.workday.com/admin-guide/en-us/manage-workday/business-processes/business-process-framework-concepts/dan1370796344630.html); [integrations](https://doc.workday.com/workday-education/en-us/course-manuals/security-for-administrators/integrations.html?toc=12) |
| **Salesforce** (CRM) | Its financial-services product is documented both as Financial Services Cloud and, in current Trailhead modules, as Agentforce Financial Services. **Person account**: a record that combines Account and Contact fields. **Household**: "a type of business account that collects related individuals", defined with a **Party Relationship Group**. **Financial account**: information about a client's financial instruments. **Financial Account Party**: a client's role on a financial account, such as owner, beneficiary or trustee. **Financial Account Transaction** and **Securities Holding**. This strategy's reading: these records describe accounts and relationships; they do not make the CRM the custodian of the assets. | Trailhead: [structure data](https://trailhead.salesforce.com/content/learn/modules/fsc_data_model/fsc_data_model_unit_1); [business lines](https://trailhead.salesforce.com/content/learn/modules/fsc_data_model/fsc_data_model_unit_2) |
| **MuleSoft** | **System API**, **Process API** and **Experience API**: three responsibilities in API-led connectivity (section 2). A **flow** processes Mule events through components, connectors and modules, and a **source** such as an HTTP listener triggers it. **Transform Message** converts input data to a new structure or format, as a drag-and-drop mapping or as a **DataWeave** script; a change in one view shows in the other. | [Flows](https://docs.mulesoft.com/mule-runtime/latest/about-flows); [Transform Message](https://docs.mulesoft.com/mule-runtime/latest/transform-component-about) |
| **Retirement recordkeeper** (fictional) | **Plan**, **participant**, **enrollment**, **elective deferral**, **employer match**, **contribution type**, **posting**, **vesting**, **distribution**: the industry's terms from the role and state tables above and the scenario's own mapping (section 4). The fictional recordkeeper publishes its own training contract. | None. No recordkeeper is named, so no vendor's documentation was read |
| **Schwab Advisor Services** (custody) | Daily close-of-business data for **positions**, **balances** and **transactions**, **pricing and security information**, **cost basis**, and **client and account profile information**. API integration is a separate offering. † | [Daily data files](https://advisorservices.schwab.com/managing-your-business/tech-integration/daily-data-files) † |
| **Plaid** (aggregation) | **Link**: the client-side component a user connects accounts through. **Item**: "a login at a financial institution". **Account**: one account a user holds at an institution. **Access token**: used for API requests about one Item. Products are separate: **Auth**, **Balance**, **Transactions**, **Investments**. **Sandbox**: a free test environment that uses test data. | [Glossary](https://plaid.com/docs/quickstart/glossary/); [documentation home](https://plaid.com/docs/) |
| **Iconixx** (compensation) | **Payee** and payee hierarchy, **commission plan**, **compensation plan**, **quota**, **sales attainment credit**, **draw**, **chargeback**, **cancellation**, **dispute resolution**, **statement**, **payout**. Its public page does not use "commission credit", "adjustment" or "accrual"; those stay this scenario's words until an authorized interface specification says otherwise. | [Sales Compensation Management](https://iconixx.com/solutions/sales-compensation-management/) |
| **Oracle Fusion Cloud Financials** (ledger) | **Ledger**, **journal**, **journal batch**, **accounting period**. Import is a chain: a file prepared from the journal import template is loaded by **Load Interface File for Import** into the **GL_INTERFACE** table, and **Import Journals** creates journals from it. **Posting** is a later step: only in an open accounting period, at the batch level, and a posted journal cannot be changed. | [How journal import data is processed](https://docs.oracle.com/en/cloud/saas/financials/26b/faugl/how-journal-import-data-is-processed.html); [Using General Ledger, 26B](https://docs.oracle.com/en/cloud/saas/financials/26b/faugl/using-general-ledger.pdf) |
| **BlackLine** (reconciliation) | Two products with different jobs: **Account Reconciliations** and **Transaction Matching**. **Matching rules**, unmatched items handled as **exceptions**, and **reconciling items** carried into a reconciliation. † | [Account Reconciliations](https://www.blackline.com/products/financial-close/account-reconciliations/); [Transaction Matching](https://www.blackline.com/products/financial-close/transaction-matching/) † |

† On 2026-11-16 the page refused or did not render for an automated read. The words come from a search engine's excerpts of the vendor's own pages, and a person reads the page before a class teaches them. Salesforce's Groups and Household data-model page refused the same way and is not used above.

### One word, several things

Where one word names different things, its owner is said with it.

| Word | What it names, by owner |
|---|---|
| **account** | A CRM account (in Salesforce, a person account or a household's business account); a participant's account in the plan; a custody account; a bank account (in Plaid, one account a user holds at an institution); a general ledger account |
| **eligible** | To participate in a plan, under the plan document; to earn compensation credit, under a compensation plan; to call an API, under an authorization scope; a file to be processed, under the completed-upload convention of section 6 |
| **accepted** | A request an API received; a file that was received; a record that passed validation; a business transaction its owner accepted. Each is accepted by a different party, about a different thing |
| **posted** | A contribution recorded to a participant's account by the recordkeeper; a journal posted to ledger balances (in Oracle, only in an open accounting period, and an imported journal is not yet a posted one) |
| **settled** | Cash that completed its payment process at the bank; a securities transaction settled at the custodian. A balance seen through an aggregator is neither |
| **balance** | A participant's account balance at the recordkeeper; a cash balance at the custodian; that figure copied into a CRM, as of some earlier time; a bank balance read through an aggregator; a general ledger account balance |
| **effective date** | In Workday, the date an event takes effect; in the scenario's mapping, a contribution's business date, kept apart from its ingestion time; the date a mapping or code-map revision starts to apply; the accounting period an entry belongs to |
| **advisor** | An investment adviser to the plan, ordinarily one of its fiduciaries; the wealth advisor who serves a household in the CRM. Being one does not make a person the other |
| **trustee**, **beneficiary** | Roles under a retirement plan (above); also roles a client can hold on a financial account in Salesforce |
| **plan** | A retirement plan; a compensation plan; a SideFX flight plan |
| **scenario** | SideFX's word for a declared scenario of a capability; in this document also Harbor's teaching scenario, the firm with its data and rules |

A requirement, mapping row or test case that says posted, accepted, eligible or balance names the owner with the word (section 4). Otherwise two teams can agree on "posted" in a review and mean two different events.

These tables are the seed of the course's glossary. When the atlas becomes data it is a contracted member of the class package (section 8): each term with its owner, its kind, the scenario meaning it maps to, how to read the mapping, its source and the date it was read. It is declared in the estate and drawn through generic primitives. It is not a content file bundled into the website (section 7). The retirement world has its role map above. The private-wealth and compensation worlds get theirs, written and reviewed the same way, before Classes 7 and 8 are authored (section 11).

## 4. Curriculum and learner deliverables

Each class begins with an imperfect business brief and ends with a reviewable artifact or executed result. Give learners raw samples, stakeholder statements and conflicting assumptions so they have to discover the integration, rather than copy a finished solution.

| Class | Hands-on work | Deliverable and acceptance |
|---|---|---|
| Preparation | Read a small API, CSV and XML example; run a supplied local setup/reset; learn the domain atlas of section 3: the roles, the lifecycle states and the words that collide. | A repeatable environment, a short explanation of transport receipt versus business completion, and one colliding word explained in two systems' terms. No cloud account required. |
| 1. Workflow discovery | Interview fictional payroll, operations, advisory and finance stakeholders, recording each one's own words; follow one person across the systems; map normal and exception paths. | As-is swimlane, system inventory, owner matrix, role and term map, and questions log. Every interface has a producer, consumer, trigger and business owner, and every ambiguous term has its owner. |
| 2. Requirements and integration choices | Turn the brief into measurable requirements; compare MuleSoft APIs, SFTP and a third-party banking option. | Integration requirements document and architecture decision record. Latency, volume, cutoff, security, recovery, cost and support obligations are explicit, and so is what a replacement implementation would have to reproduce (section 5). |
| 3. Mapping and contracts | Profile inconsistent records; map identities, decimals, dates and codes; define acknowledgments and error records. | Mapping workbook and versioned interface contracts, with valid/invalid examples and requirement links. No silent defaulting of unknown identities or money. |
| 4. APIs and MuleSoft patterns | Implement a small account/status or contribution API flow; map a payload; examine authentication, pagination and duplicate submissions. | Runnable API exercise and sequence design. When available, implement the same mapping in Mule/DataWeave and retain its real execution evidence. |
| 5. SFTP and batch processing | Transfer a file using keys; handle partial upload, naming, manifest totals, duplicate delivery and acknowledgments. | Batch design and executed transfer evidence. File delivery never marks records posted. A second delivery creates no duplicate financial effect. |
| 6. Retirement integration | Carry a payroll contribution batch through recordkeeper simulation, acknowledgment and accounting/reconciliation. | End-to-end trace and exception report. Accepted, rejected and duplicate records are accounted for, and cash differences remain visible. |
| 7. Private wealth and banking | Connect CRM relationships to simulated custody positions, cash and transactions; optionally exercise Plaid Sandbox. | Wealth integration design with as-of timestamps, consent assumptions, reconciliation and stale/missing feed handling. Aggregation is not represented as settlement. |
| 8. Compensation and close | Process a synthetic compensation event, correction and payout export; import ledger data and reconcile. | Iconixx/Oracle/BlackLine scenario package with audit lineage. Adjustments preserve the original event and do not silently rewrite approved results. |
| 9. Integration testing and handoff | Execute system integration tests, triage defects, organize business acceptance and present an engineering handoff. | Traceability matrix, test results, defect register, acceptance record and runbook. Another engineer follows the design without instructor interpretation. |

Cloud deployment and a second-cloud comparison are electives after the local exercise works. They hold the scenario and expected results fixed while changing identity, hosting, storage and observability. They do not introduce new business rules merely to demonstrate a service.

For the first pilot, fully author Classes 1–3 and a narrow version of the Class 6 contribution exercise. Publish the remaining class outlines with truthful availability. Build each full class from the prior class's artifacts and actual learner feedback.

### The engineering handoff package

Use the same small set of artifacts throughout the curriculum:

| Artifact | Required contents |
|---|---|
| Workflow and system inventory | Current/target process, actors, handoffs, exceptions, systems of record, interface owners, the role and term map (each term with its owner), source evidence and unresolved questions. |
| Integration requirements | Requirement identity, business purpose, trigger, direction, frequency, volume, latency, cutoffs/timezone, classification, authorization, retention, availability, reconciliation and measurable acceptance. |
| Mapping workbook | Source/target fields and types, authority, key/crosswalk, transformation, null/default policy, units/currency, scale/rounding, effective dates, code lists, validation/error treatment and examples. |
| Technical design | Context and sequence diagrams, interface/version, payloads, transformations, authorization, idempotency, transaction boundaries, async states, failure routing, observability, deployment and rollback/correction responsibilities. |
| Test package | Requirements-to-cases matrix, environment and dataset revision, setup, inputs, steps, expected business outputs, evidence locations, actual results, defects, retest and exit criteria. |
| Operations and handoff | Runbook, owner contacts by role, monitoring, reconciliation process, support boundaries, release/cutover checks and known limitations. |

Illustrative mapping rows for the retirement scenario follow. These are training fields, not representations of a vendor's proprietary schema.

| Source field | Target field | Rule to specify and prove |
|---|---|---|
| `worker_ref` | `participant_ref` | Look up the versioned employer/participant crosswalk; preserve leading zeroes; reject an unresolved identity. |
| `deduction_amount` | `amount` and `currency` | Parse an exact decimal in the declared currency; apply the declared scale and rounding; prohibit floating-point drift in financial totals. |
| `pay_period_end` | `effective_date` | Preserve business date separately from ingestion timestamp; declare timezone only where a timestamp is meant. |
| `deduction_code` | `contribution_type` | Use an effective-dated code map; reject unknown codes instead of assigning a convenient category. |
| `source_event_id` | `external_reference` | Scope uniqueness to source and employer; distinguish a duplicate from an authorized correction. |
| `batch_control_total` | reconciliation input | Compare against parsed records and separately against accepted posting amounts; retain each difference and its reason. |

An example trace is `RET-REQ-04` (no duplicate posting) → a source-event mapping → the idempotency design → the duplicate-delivery case → observed posting count and amount → assessor decision. Every material requirement needs this chain; the names themselves carry no execution authority.

## 5. Choosing the integration approach

Require a decision record for each interface. Score alternatives against that interface's real obligations, rather than selecting a single integration technology for the whole firm.

| Approach | Good initial fit | Questions the learner must resolve |
|---|---|---|
| Synchronous API, with MuleSoft where justified | Interactive status, account lookup, validation and bounded commands needing an immediate answer. | Timeout ambiguity, authentication scope, rate limits, idempotency, payload/version compatibility and who owns orchestration. Do extra API layers provide actual reuse? |
| Asynchronous API, event or job | Long imports, notifications and work that completes after initial acceptance. | Correlation, completion evidence, duplicates, ordering, status ownership, event verification and reconciliation after missed notifications. A webhook is not a guarantee of final settlement. |
| SFTP batch | Scheduled partner exchanges, payroll/custody files and interfaces constrained by the receiving system. | File dialect, encoding, compression/encryption requirements, host keys, completed-upload marker, counts/totals, acknowledgment, partial rejection, cutoff and correction procedure. |
| Third-party banking/financial service | Supported aggregation, consent and institution connectivity where the provider covers the required product. | Institution/product coverage, data freshness, consent/revocation, outage behavior, permitted use, pricing, operational accountability and limits of sandbox fidelity. |

For the first retirement slice, choose SFTP for the scheduled payroll batch and an API for inspecting its processing result. Later deliver the same logical dataset through an API and compare the evidence. SFTP is a secure transport when correctly configured; its main educational distinction is file lifecycle and batch semantics, not an assertion that APIs are inherently safer.

Fault handling in the integration being taught is distinct from flight control. A lesson may demonstrate duplicate delivery or a declared correction procedure. It may not add a retry, fallback or recovery framework to the flight foundation. A flight step that fails its acceptance stops with its actual state; subsequent work follows the existing authorized revision/transition rules.

### Substitution shows what the organization keeps

The owner's phrase for the risk is "capability dependency becomes the new debt". This strategy reads it as follows: an organization that cannot state what its integration means, apart from the product that implements it, cannot change that product. The workshop teaches the opposite position, and makes it something an engineer demonstrates. When an implementation changes, the organization still holds:

- the business obligation and its owner;
- the identity and mapping rules;
- the contract and policy revisions that applied;
- the accepted and rejected cases;
- the evidence behind earlier outcomes;
- the conditions under which another implementation is acceptable.

The first five are the handoff package of section 4. The sixth is recorded in the architecture decision record: what a replacement must reproduce, and what it must qualify again.

Three controlled substitutions exercise this. Each holds the requirement and its acceptance cases fixed and changes one thing.

| Substitution | Held fixed | What it reveals |
|---|---|---|
| Transport: the same logical dataset by SFTP, then by API (above) | Records, mappings, expected dispositions and reconciliation | Which assumptions belong to the business obligation and which to the transport: file completeness and manifest totals on one side, request idempotency and timeout ambiguity on the other |
| Runtime: one qualified exercise on a second cloud (section 10) | Business acceptance and expected results | Which identity, packaging and observation assumptions belong to the provider, and what must be qualified again |
| Implementation: the same flow on a conventional integration platform or ESB, in an authorized environment (section 11, slice G) | The requirement, the meaning of its contracts and its acceptance cases | The comparison below |

An integration platform and SideFX overlap in the work they do: integration, transformation, orchestration, authorization, failure handling and observation. Compare them on evidence, with the same cases.

| Question | What to observe |
|---|---|
| Where does business meaning reside? | Which artifacts own the requirements, mappings, rules and composition |
| What does a change touch? | Which declarations, implementations, deployments and consumer surfaces change for one revised mapping |
| How is an outcome justified? | Whether a result traces to its input, authority, revision and execution |
| What does replacement require? | Which provider assumptions change, and what is qualified again |
| What does the next delivery cost? | Discovery, implementation, review, support and maintenance effort, measured (section 8) |

Record each row as an observation with its evidence. There is no single score and no predetermined winner. Depending on the interface, the supported result may be to keep the existing tooling, replace one responsibility, or use SideFX capabilities for the whole flow. A simulator cannot stand in for the other platform here (section 2); the comparison waits for an authorized environment and states its fidelity.

The learner's demonstration is narrower and checkable: change an admitted implementation, preserve the business meaning, and establish the required outcomes again.

## 6. Simulation architecture and the first executable slice

Implement only the observable behavior needed by the lesson. Start with a deterministic fixture generator, a real local SFTP endpoint, a small HTTP service and a batch processor outside the website runtime. A local container or VM can run OpenSSH's SFTP subsystem through `sshd`. [OpenSSH documentation](https://man.openbsd.org/sftp-server)

The first slice is:

1. Read a seeded synthetic payroll batch and its declared manifest.
2. Transfer it into a staging location; a completed-upload convention makes it eligible for processing.
3. Validate and map each record against the pinned training contracts and reference data.
4. Produce accepted/rejected/duplicate outcomes and a simulated posting result.
5. Compare posting totals with a synthetic remittance and ledger extract.
6. Retain the actual results and expose a generic evidence view and assessment.

Use a fixed logical clock and seed for repeatable cases. Inject faults through scenario data. Avoid a comprehensive imitation of Workday, Oracle or a custodian: one endpoint or file exchange with documented semantics is enough for a class. Keep domain transformations in declared estate/provider implementations, not the consumer or a universal transformation interpreter added to it.

Supply a learner guide, facilitator guide, reset procedure, expected-result dataset and known limitations. Learners can modify an integration artifact in their lab; the website is not a browser terminal or an unrestricted code-execution service. Validate submitted artifacts and run them only in an appropriately isolated lab execution scope.

The retirement/private-wealth portal used as the business subject can be a small lab artifact or prototype. It is distinct from the SideFX learning website. Its simulated banking behavior must not become bespoke financial logic in the consumer.

### What each observation establishes

The domain teaches well because plausible observations disagree. A payroll file can arrive complete and contain an unresolved participant. A contribution can be accepted while its remittance is unmatched. A batch can balance and still credit the wrong people. A corrected mapping can pass today while yesterday's assessment still belongs to the earlier revision.

Ask the same question of every observation in a lab, a test and an assessment: **what fact does it establish, who has the authority to establish it, and what obligation is still open?**

| Observation | What it establishes | What still needs evidence |
|---|---|---|
| The complete file reached the receiving location | Transport completed under the declared file convention | Record validity, participant identity, posting and reconciliation |
| A record passed mapping and validation | The record conforms to the pinned contract and reference data | Whether its posting happened |
| The recordkeeper reports a posting | A contribution was posted under the fictional recordkeeper's contract | That it went to the right participant, that the cash arrived and that the ledger agrees |
| The declared reconciliation checks pass | The compared records and amounts agree under those checks | Every obligation outside the checks' stated scope |

**One obligation per declared scenario.** Here "scenario" is SideFX's word, a declared scenario of a capability, not Harbor's teaching scenario. The retirement flow is a composition: receipt, identity resolution, posting, reconciliation and assessment each have their own responsibility, input, outcome and evidence. Declare each as its own responsibility and compose them through typed bindings. Do not author one scenario that claims the whole business process. A stage's success is never the next stage's evidence, and the learner sees each stage's own outcome, not one flattened pass or fail.

### Acceptance cases for the slice

The following are proposed case data for the lab's governed contracts and shared observations, not new handwritten repository assertions:

| Case | Required observation |
|---|---|
| Valid batch | Every input record has a disposition; expected participants and amounts are posted; reconciliation matches the fixture. |
| Same batch delivered again | The duplicate is identified and retained; no second financial posting occurs. |
| Partial upload or incorrect checksum | Processing does not treat incomplete bytes as a valid batch; the cause is visible. |
| Unknown participant or contribution code | The record is rejected or quarantined under the declared policy; no invented mapping. |
| Mixed valid and invalid records | The declared atomic/partial-acceptance policy is honored and totals reconcile to each disposition. |
| Decimal, negative amount or reversal | Exact amounts follow the scenario's declared policy; a correction references the original event. |
| Late or out-of-order record | Business date and processing time remain distinct; the expected exception is recorded. |
| Timeout after an accepted request | Observations distinguish uncertainty from rejection; the declared status/reconciliation procedure resolves the case without double posting. |
| Missing or mismatched remittance | Contribution acceptance does not imply cash settlement; the difference remains unresolved. |
| Unauthorized learner or wrong scope | The second learner cannot read or act on the first learner's private evidence or execution scope. |
| Changed mapping after an assessment | The earlier assessment remains attributable to its original revision and is not applied to the changed work. |

Use input counts, disposition counts, monetary totals and event lineage as separate observations. Do not mark a financially balanced but incorrectly allocated batch correct. Require an independent expected-result fixture; do not calculate the expected result with the same transformation being assessed.

### A three-record fixture

A proposed training batch, small enough to check by hand. Amounts are exact decimals in the batch's declared currency.

| Source record | Its `worker_ref` resolves to | Amount | Expected disposition |
|---|---|---:|---|
| Contribution A | Participant A | 100.00 | Accepted and posted to A |
| Contribution B | Participant B | 200.00 | Accepted and posted to B |
| Contribution C | No crosswalk entry | 50.00 | Rejected, with its reason recorded |

Submitted: 350.00. Expected accepted: 300.00. Expected rejected: 50.00. Four variations of this one batch show where a plausible success signal falls short of the business obligation.

| Variation | What a quick look shows | What the independent expected result shows |
|---|---|---|
| The same batch is delivered again | Two successful deliveries | The second is retained as a duplicate and posts 0.00 more. Posted value stays 300.00 |
| 200.00 is posted to A and 100.00 to B | A posted total of 300.00, equal to the accepted total | Both allocations are wrong. The totals pass and the per-participant comparison fails |
| The remittance is 290.00 | Every accepted record is posted | Accepted contributions exceed the cash by 10.00. The difference stays open until it is explained |
| The mapping is revised so that C resolves | Three accepted records and no rejection | A new revision, with its own expected result and its own assessment. The assessment of the first revision stays with the first revision |

Each variation is one of the acceptance cases above, and the allocation check is the lab's form of the plan-level to participant-level reconciliation of section 3. The fixture's expected results are written independently of the transformation they assess.

## 7. Fit to the website and estate

The governing rules are [architecture](architecture.md), the [consumer stability contract](consumer-stability-contract.md), the [fixed Host API boundary](sfx-api-foundation-boundary.md), the [authoring-flight foundation](authoring-flight-foundation.md), the [authoring lifecycle](capability-authoring-lifecycle.md) and [testing policy](testing.md).

| Existing foundation | Reuse | Remaining workshop work |
|---|---|---|
| Workbench conversations, approval and run following | A learner requests an authorized exercise and inspects its real execution. | Qualify training authorization, learner isolation and the declaration-driven interaction path. |
| Retained outcomes, query captures and outcome views | Present structured artifacts, tables, comparisons, documents and evidence through existing primitives. | Admit the course's outcome contracts/views and prove complete delivery and readable unavailable states. |
| Program decision rendering | Display estate-issued assessment/progression bound to a run, output digest and claim. | Estate assessment and progression declarations; a completed run must not become a consumer-computed pass. |
| Generic authoring, composition and flight release | Create and check candidates, compose retained plans and reuse admitted capabilities. | Prove the complete autonomous authoring and subsequent reuse cycles for a class. Existing editors alone do not establish that proof. |
| CMS articles and revisions | Publish instructional prose through existing content contracts. | Course/enrollment/execution authority remains estate-owned; publishing an article does not create a learning runtime. |

Implementation anchors include `src/server/workbench/programs.js`, `captures.js`, `outcomes.js` and `views.js`; `contracts/workbench/program-decision.schema.json`, `decision-binding.schema.json`, `query-capture.schema.json`, `outcome-view.schema.json` and `retained-outcome.schema.json`; and `src/lib/flight-release.js` with `scripts/flight/compose.mjs`.

The [existing boot-camp plan](boot-camp-plan.md) contributes its continuous capstone, lab package and evidence-based portfolio ideas. Its 2026-11-12 implementation prescriptions must be reconciled with the later governing decisions:

- Progression and assessment are estate decisions, not calculations added to the website.
- New reads use admitted estate capabilities through existing admission/output/evidence operations. Do not implement the older proposal's new Host GET endpoints.
- New courses must arrive as admitted runtime declarations. Adding this curriculum to bundled `src/content/workbench-programs.json` and generating another identity enum would reproduce the release-coupling gap in the [stability audit](consumer-stability-audit.md).
- Flight working files belong under [flight-work](../flight-work/README.md); execution evidence belongs in `sfx-identity-database` and is referenced by run/artifact identity and digest.

The generic consumer may need a missing reusable interaction primitive. Establish that gap with a concrete class, define the shared contract and implement the smallest correction with unrelated cases. Do not build a course-specific controller, scoring engine, simulator, cloud adapter, scheduler or parallel learning platform inside the website.

### Views the domain can be read through

Architecture boxes are one way to see Harbor. Three others follow the domain instead. Each maps onto an outcome-view primitive that is already registered (`contracts/workbench/primitives/`), so each can be a published view over an outcome the estate declares, with no new screen in the website.

| Experience | What the learner sees | Primitive | What the estate's outcome must carry |
|---|---|---|---|
| A participant's journey | One employee from hire through eligibility, enrollment, deductions, posting and later events, in order. Each entry has its time, the system that recorded it, its kind and its evidence, and a term appears where it first matters | `timeline` | An ordered array of entries with those members |
| A household and its relationships | Clients, advisors, accounts, holdings and institutions, each with a kind and a state, and who relates to whom. Which facts are the CRM's and which came from the custodian or the aggregator, with their as-of times | `relations`, with `table` or `facts` | Nodes, the edges between their identities, and each fact's source and as-of time |
| A transaction's journey | One instruction through transmission, business processing, accounting and reconciliation, with two systems' records side by side where they disagree | `comparison`, with `timeline` | Two record sets matched by a key, and a verdict per row. A row on one side only is drawn as missing on the other, never dropped |

These are directions to design, not screens of an implemented Harbor environment. A view is published data over an outcome contract and needs no consumer release. Whether the registered primitives are enough is established by validating each view against actual retained outcomes. A primitive that proves to be missing follows the rule above: one concrete class, a shared contract, unrelated cases.

The same enterprise looks different to the employee, the employer's benefits staff, the payroll specialist, the advisor, the integration engineer and the controller. Each viewpoint is a different outcome that the estate declares, with its own contract and its own published view. The consumer selects a view by outcome contract identity, never by a role, a course or a vendor name.

When screen design begins, produce `designs/retirement-wealth-workshop/index.html` and a clickable prototype before the implementation plan for those screens. The design must cover visible Sign in, navigation/breadcrumbs, command palette, keyboard and phone layouts, persistent assistant access, private learner work, instructor review, retained evidence, the three domain views above and empty/unavailable states. Platform actions, including starting/resetting a lab, submitting work and reviewing evidence, must be reachable through the generic UI; terminal exercises can still be part of the engineering coursework. A prototype proves neither admission nor runtime behavior. This strategy is not that screen-design deliverable.

## 8. Class packages and flight-based authoring

Author each class as a versioned package. Proposed package members are learning outcomes, prerequisites, scenario revision, sources/access dates, fidelity, dataset and artifact digests, requirements, mappings, interfaces, lab instructions, expected cases, rubric, authorized actions and evidence requirements. Prefer references to existing admitted artifacts over copied implementations.

Before package or content data is stored, published or exchanged, its boundary needs an enforced, versioned JSON Schema registered in `contracts/manifest.json` and `contracts/boundaries.json`. Reuse existing contracts where they fit; extend only the observed gap. The same applies to assignments, learner submissions, assessment decisions, fixtures, policies and external answers. Original CSV/XML/OpenAPI artifacts retain their dialect/version and native checks where applicable; their normalized JSON records and provenance still cross contracted boundaries. Do not claim that a loose Markdown description enforces a financial rule.

Invariant constraints belong in schemas. Course-specific values, mappings, rubric thresholds and simulated financial rules are declared data. Consumer policy values belong in the existing contracted `src/policy/*.json` mechanism. Neither lesson identity nor a provider name may select bespoke consumer behavior.

Use this authoring sequence for every slice:

1. **Declare intent and scope.** State the learner outcome, authorized effects, sources, required artifacts and acceptance. Include a discovery step that checks the current full catalogue and session before asserting a capability is missing.
2. **Compose and retain.** Use the pinned flight foundation to compose the plan; retain its exact revision and authorization before execution, including the discovery step. All local work, reviews and verification belong to declared work. Disclose unavoidable pre-plan bootstrap as a retained deviation, never as retrospectively planned execution. An unsupported action is an explicit foundation gap; it cannot silently acquire flight conformance.
3. **Reuse first.** Bind existing admitted capabilities for fixture preparation, transformation, execution, comparison and artifact delivery where available. The needed functions are responsibilities to discover or author, not a claim that capabilities with these names are already published.
4. **Author the smallest missing piece.** OV3 performs normal authoring and orchestration. Inference may draft prose or propose mappings within declared steps; deterministic checks and executed observations establish correctness. Frontier assistance is reserved for an actual foundation defect.
5. **Check, execute and assess.** Validate candidate artifacts and run the declared proof cases. Have the subject-matter reviewer verify domain meaning and an independent learner verify usability. Retain actual failures and deviations.
6. **Admit and publish the candidate.** Admit only a qualified candidate through the existing governed authoring process. Publish the lesson and its supported outcome views, then rediscover and use the admitted revision. Candidate admission is distinct from promotion of the completed flight's composition.
7. **Land, promote and reuse.** Retain actual outcomes, evidence and deviations in the identity database. Qualifying landed work can then undergo governed promotion into a reusable workflow or composed capability. The next class consumes the admitted revision; it does not inherit a previous candidate's fulfilled obligations merely by copying its profile.

### Required two-cycle proof

Cycle A authors and qualifies the retirement batch lesson/capability, admits it, publishes it, rediscovers it and uses it. Cycle B addresses a new objective, first a second employer with its own versioned mapping (below), and successfully reuses that admitted revision through the autonomous estate path.

Hold the consumer source/build/bundle and Host operation surface unchanged across both cycles. Retain the exact revisions, authorizations, requests, outputs and evidence bindings. Neither cycle depends on an external coding agent for routine completion. If a missing generic primitive requires a foundation release, make that correction before restarting the measured proof.

The [conformance plan](authoring-conformance-plan.md#81-lifecycle-closure) owns the open lifecycle connections. A successful manually assisted lesson can establish its own teaching or component result while the autonomous reuse qualification remains open. Do not label that outcome a completed capability flywheel.

### What the two cycles test

The proof tests one architectural promise: **new capability becomes available through the existing consumer because the estate changed.** The unchanged consumer is the evidence that locates the new meaning. If the second class needs a course-specific controller, an identity enum, a scoring branch or a Host operation, the boundary still needs work, and the proof has found where.

Choose a nearby objective for the first Cycle B: a second employer with its own versioned mapping, not the private-wealth workflow. A nearby objective keeps the experiment readable. It shows which admitted revision was reused, which new declaration was needed and which obligations needed fresh evidence. Private-wealth reconciliation is a later cycle.

Report two conclusions separately:

1. **Architectural reuse.** The later objective consumed the admitted capability through the established path. A successful Cycle B establishes this.
2. **Economic improvement.** The later objective took less effort or left a smaller continuing burden. Only measurements establish this.

For the second, record what the [architecture decision rubric](gcp-integration/19-sidefx-architecture-decision-rubric.md) asks for in its sections 1 and 5 (the rubric is a draft working aid, not admitted policy): the effort to deliver the next comparable example, the continuing burden, and which reuse or learning caused the change. For a class, that is the authoring, qualification, instructor intervention, support and correction effort of each cycle, taken from the retained flight and run evidence and the after-class record of section 12. Cycle A is the baseline. Set no numerical target before it exists.

The measurement of reuse recorded in [architecture achieved](gcp-integration/27-architecture-achieved.md), a dated record kept with the GCP integration material, is narrow: a second declared-read capability authored in 95 seconds on the first one's authoring surface, with its limit stated as not proven for pure-mechanics or provider-backed capabilities. The workshop tests the same proposition where it is harder: business meaning, external boundaries, learner interaction and assessment together.

## 9. Assessment and integration testing

This section assesses the first result of section 1, the engineer's competence. Admission and reuse (section 8) and evidence about the platform are accepted on their own terms; a learner's rubric result says nothing about either.

Assess the engineering artifacts and observed behavior separately. Proposed initial rubric weights are workflow/requirements 20%, mapping/contracts 25%, technical design 25%, executed testing 20% and handoff/operations 10%. An initial pass threshold of 80% is a pilot hypothesis to validate and encode as admitted assessment data, not a literal to place in UI code.

Require all critical controls regardless of the total score: no duplicate financial effect, no silent loss, no cross-learner access, correct money/identity handling, and traceability to the tested revision. An assessor's judgment on design quality is attributed judgment; a deterministic reconciliation result is an executed observation. Preserve that distinction.

The integration test document must distinguish:

- **Contract and component validation:** shapes, required fields, code maps and isolated transformation examples.
- **System integration testing:** real lab boundaries, authentication, file/API lifecycle, correlation, failure outcomes, posting and reconciliation.
- **Business acceptance:** a domain reviewer verifies that the workflow fulfills the stated business requirement, including operational exceptions.
- **Operational readiness:** reset/correction, access boundaries, monitoring, evidence retention and cleanup.

Every case records requirement, dataset revision, preconditions, procedure, expected result, actual result, artifact/run reference, defect and retest. A submitted design, executed test and accepted outcome are separate states. Assessment changes retain the previous decision and its scope.

Extend existing contract-derived JSON cases and generic observations for product behavior. Preserve intentionally red migration checks. Do not add per-vendor assertions that restate schema rules or invent another test runner. A genuinely new repository check follows the existing testing-policy approval and registration process.

## 10. Cloud progression and economics

The local edition requires no cloud consumption. Its total cost still includes authoring, review, support and learner equipment. Reuse an existing authorized training environment for the first cloud class; keep it isolated from website production and from real financial systems.

| Stage | Suggested deployment | What it teaches |
|---|---|---|
| Local | Small HTTP service, terminating batch process, OpenSSH SFTP and synthetic files. | Mapping, protocols, faults, reconciliation and repeatability. |
| First cloud | One API/service, one batch job and object storage; existing estate identity/evidence mechanisms remain authoritative. | Workload identity, deployment, resource limits, logs, storage access and teardown. |
| Vendor sandbox | A supported sandbox such as Plaid, or an authorized CRM development org. | Actual authentication, request/response behavior and sandbox limitations. |
| Comparative elective | Port one qualified scenario to a second cloud: the runtime substitution of section 5. | Differences in identity, packaging, observations and measured cost with business acceptance held fixed. |
| Licensed vendor lab | A specifically authorized MuleSoft, Workday, Oracle, BlackLine or custody environment. | Actual vendor configuration and operational constraints absent from simulation. |

For GCP, Cloud Run services fit HTTPS workloads and jobs fit terminating batch work; a normal Cloud Run HTTPS service is not an inbound SFTP server. For Azure, Container Apps Consumption can scale to zero and jobs stop consuming resources when complete. AWS Lambda fits small event/API functions rather than an arbitrary persistent container or SFTP server. Use separate object storage and price its operations and retention. [Cloud Run contract](https://docs.cloud.google.com/run/docs/container-contract), [Azure billing](https://learn.microsoft.com/en-us/azure/container-apps/billing), [Lambda pricing](https://aws.amazon.com/lambda/pricing/)

Choose the first cloud on existing authorization, operator familiarity and the learning objective, not the number of services it can demonstrate. Do not introduce Kubernetes, a multi-cloud abstraction or a managed database merely for the first batch exercise.

### A transparent cost model

Estimate cohort cost as compute + requests + storage/retention + network + logs + builds/registry + fixed services + vendor licenses + model usage + authoring/support labor. Keep infrastructure and labor separate so inexpensive execution does not hide expensive content production.

As an illustration, 20 learners each running 10 one-minute jobs at 1 vCPU and 0.5 GiB consume 12,000 vCPU-seconds and 6,000 GiB-seconds. At the checked Cloud Run Jobs Iowa rates of $0.000018/vCPU-second and $0.000002/GiB-second, gross compute is **$0.228**, before free allowances. This assumes the entire billed instance lifetime is one minute and excludes every other cost category above; it is not a cohort quote. Measure real startup and runtime before budgeting a class. [Cloud Run pricing](https://cloud.google.com/run/pricing)

Fixed services can dominate. AWS's US East SFTP pricing example is $0.30 per endpoint-hour: **$216 for 30 days**, before data/storage and related charges. Stopping the endpoint does not end that charge; deletion does. A genuinely four-hour endpoint lifetime would instead contribute $1.20. Use local SFTP for normal teaching and a bounded managed-endpoint demonstration only when it is the learning objective. [Transfer Family pricing](https://aws.amazon.com/aws-transfer-family/pricing/), [billing FAQ](https://aws.amazon.com/aws-transfer-family/faqs/)

Set a proposed **$50 infrastructure allowance for the first cloud pilot**, excluding paid vendor licenses and labor. Before admission, replace that planning allowance with a region-specific estimate covering every resource and the planned duration; if it does not fit, shrink the exercise or revise the authorized budget. This is a planning target, not a guaranteed billing ceiling or spending authorization.

Use maximum instances/concurrency, bounded execution, small datasets, limited log retention, resource expiry and verified teardown. Keep credentials in existing estate/provider custody; learners receive scoped training access. Avoid live model calls in the deterministic scoring path; cache qualified teaching artifacts and measure authoring-model usage separately.

Azure budgets notify rather than stop consumption. GCP now also documents service-scoped spend-cap budgets for eligible services, but enforcement can be delayed, in-flight requests finish and persistent fixed charges continue. Neither replaces resource limits and cleanup. [Azure budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets), [GCP spend caps](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps)

## 11. Delivery sequence and release gates

Each row is a separately scoped flight or small set of flights. Estimates should be made after discovery of its actual contracts and dependencies; the existing open foundation work makes a reliable whole-platform date premature.

| Slice | Work to land | Completion evidence |
|---|---|---|
| A. First teachable class | First the domain atlas of section 3, confirmed by the subject-matter reviewer, as the course glossary. Then the Class 1 guide, stakeholder brief, synthetic samples, artifact templates and instructor rubric; outlines for the rest. | The reviewer confirms the atlas's roles and terms against their sources. A reviewer can teach the class from the package. An engineer who did not author it produces an assessable workflow and requirements inventory, and can say what each system calls the same person and what a colliding word means in each. |
| B. First executable integration | Classes 2–3 materials plus the narrow retirement contribution simulator, real local SFTP, expected datasets and exception cases. | Independent setup/reset; reproducible accepted/rejected/duplicate results; accurate allocation and reconciliation; retained evidence for a successful and failed case. |
| C. Generic learning delivery | HTML design review/prototype, then supported runtime course declarations, assignments, evidence submission and estate decisions through the workbench. | Two learners remain isolated; navigation and accessibility work; unsupported/unavailable states are truthful; lessons and decisions preserve revision/evidence bindings. |
| D. Autonomous class reuse | Qualify the primary authoring lifecycle with the two cycles in section 8. Repair only observed shared foundation gaps. | Admitted revision reused by a later objective, complete authoritative outcomes, no routine frontier dependency, unchanged consumer artifact and Host surface across proof. Reuse and economic effect are reported separately, with each cycle's measured effort. |
| E. Remaining core classes | Add APIs/MuleSoft, full batch work, wealth/banking, compensation/close and testing/handoff as individual class packages. Before a class is authored, add its world's role map, lifecycle states and colliding words to the atlas, and have them confirmed. | Each class has an independently completed exercise and traceable assessment; new supported class data requires no consumer redeploy. |
| F. One cloud pilot | Run one qualified exercise in an authorized training environment and remove its temporary resources. | Matching business results, actual deployment/access/log evidence, itemized consumption, cleanup verification and a revised measured cost estimate. |
| G. Advanced electives | Vendor-connected environments, a second cloud, or the like-for-like comparison with a conventional integration platform (section 5), only where demanded by the course. | Confirmed entitlement and supported interfaces; precise fidelity statement; evidence for the additional learning outcome. A comparison holds the requirement and acceptance cases fixed and records each observation with its evidence. |

A and B can proceed while generic delivery is being designed and qualified; their artifacts are still valuable teaching material. They do not establish that C or D is complete. Website-owned generic work proceeds wherever its contracts are settled, with truthful missing/unavailable states; lack of a vendor tenant is not a reason to postpone the simulated course.

Begin the next implementation flight with Slice A, and begin Slice A with the domain: the atlas's roles, lifecycle states, system vocabularies, colliding words and one person's identities, each confirmed against its source. Fixtures, contracts and screens are then written in that vocabulary. Its concrete outputs are the reviewed atlas, the fictional-firm brief, workflow/system inventory template, integration requirements template, mapping template, technical-design template, test-plan/traceability template, synthetic sample pack and facilitator guide. Then execute an independent dry run and use the findings to scope Slice B. Do not author all nine classes before testing the first one.

## 12. Ownership and maintenance

| Responsibility | Accountable role |
|---|---|
| Learning outcomes, scenario scope and pilot priorities | Curriculum owner |
| Financial workflow accuracy, the domain atlas's roles and terms, and business acceptance | Retirement/wealth operations subject-matter reviewer |
| Interface contracts, mappings and implementation handoff | Integration lead |
| Estate declarations, authorization, qualification and reuse | Estate/OV3 integration owner |
| Shared consumer interactions and accessibility | Website foundation maintainer |
| Independent exercise completion, defects and learner support | Instructor and pilot reviewers |

These are responsibilities, not new identity roles or permission grants. A small initial team may combine them while keeping independent acceptance review.

Before each cohort, recheck vendor documentation/access, the atlas's terms and the dates they were read, source versions, container/runtime dependencies, lab reset, source licenses and costs. Re-run the qualified cases after a contract or mapping change. Preserve the exact lesson, dataset, interface and rubric revisions used by each learner; a later revision cannot rewrite earlier evidence.

After each class, record actual completion time, authoring and qualification effort, instructor interventions, support and correction effort, ambiguous requirements, defects and operating cost. Use those observations to revise that class and to choose the next reusable capability. Retire superseded material through the declared lifecycle while keeping prior evidence accessible under its retention policy.

Keep this strategy in the repository and update slice status with the work that establishes it. Retain execution evidence in the identity database, not as a new local receipt framework. Pushes to `main` remain owner-authorized releases under [the deployment policy](deploy.md).
