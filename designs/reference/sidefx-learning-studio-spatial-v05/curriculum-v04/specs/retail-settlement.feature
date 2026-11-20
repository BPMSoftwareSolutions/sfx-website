# TEACHING PROPOSAL — NOT ADMITTED EXECUTION AUTHORITY
# Synthetic retail settlement case. One scenario obligation per scenario;
# each And step is a supporting signal, not a second independent outcome.
@course:enterprise-platform-engineering
@case:retail-settlement-reconciliation
Feature: A store can submit and track a settlement batch
  As an authorized retail operator
  I want an accurate view of the settlement I submitted
  So that I can distinguish receipt, processing and actual reconciliation

  @scenario:submit-eligible-batch
  Scenario: Accept an authorized batch for processing
    Given an authorized store submission with a valid batch contract
    When the batch submission is admitted
    Then one durable batch claim is available
    And the claim has an inspectable receipt

  @scenario:refuse-unauthorized-submission
  Scenario: Refuse a submission without the required authority
    Given a batch request whose caller lacks the required store permission
    When submission authorization is evaluated
    Then the submission is refused without a financial effect
    And a refusal receipt identifies the governing policy

  @scenario:submit-once
  Scenario: Prevent a competing submission from creating a second effect
    Given two callers referring to the same eligible batch and version
    When the guarded submission claim is resolved
    Then at most one caller holds the admitted submission claim
    And the claim result records the competing state

  @scenario:retain-uncertain-result
  Scenario: Preserve uncertainty when the partner response is lost
    Given a committed submission claim and a missing partner response
    When the submission result is classified
    Then the local status remains uncertain rather than settled
    And a receipt records the unresolved remote-effect identity

  @scenario:reconcile-authoritative-confirmation
  Scenario: Establish reconciliation from admitted partner evidence
    Given a batch with a confirmed partner reconciliation record
    When the reconciliation evidence is admitted
    Then the batch is available as reconciled
    And the outcome references the partner confirmation evidence

  @scenario:respond-from-authorized-state
  Scenario: Read the batch status without inventing a settled outcome
    Given an authorized status request and an outdated cache entry
    When the batch status is resolved
    Then the viewer receives an accurately qualified status
    And the response identifies the status source and freshness
