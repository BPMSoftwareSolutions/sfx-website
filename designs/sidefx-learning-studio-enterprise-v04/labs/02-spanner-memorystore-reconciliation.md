# Lab 02 — The cache says settled. The database says pending.

**Course:** Google Cloud Platform Engineering · **Level:** Senior → Principal  
**Mechanisms:** Spanner transaction, local/remote uncertainty, Memorystore cache, data authority, concurrent claims  
**Competencies:** PE-01, PE-02, PE-04, PE-05  
**Artifact status:** Complete teaching design. SQL and timing fixtures are illustrative; nothing has run on Spanner or Memorystore.

## The story

Two clients submit the same batch at nearly the same time. We only want one authorized submission to reach the external settlement partner. The application records the attempt in a database before making that remote call. It also caches status reads to keep its dashboard responsive.

The first client sends the request, but the partner's reply gets lost. Meanwhile, the cache has an older status. The second client asks if the batch was settled.

What should the system say?

## Explore — where the guarantee lives

Use the actual `sfx-springboot` `WorkbenchService.java` as an architectural precedent. It commits a guarded `SUBMITTING` claim before a remote Host admission and exposes an interrupted claim as `UNCERTAIN`. This is *repository code for SideFX approval*, not a ready-made settlement service.

For the training workload, consider this **proposed Spanner SQL**, used inside a short read-write transaction:

```sql
UPDATE settlement_batch
SET status = 'SUBMITTING',
    version = version + 1
WHERE batch_id = @batch_id
  AND status = 'READY'
  AND version = @expected_version;
```

The client must verify that one row was changed and that the transaction **successfully committed**. An attempted UPDATE is not proof of a durable claim. The partner call occurs *after* the commit, not inside the Spanner transaction.

Spanner's documented default read-write transaction semantics include strong transaction guarantees; those guarantees apply to Spanner data, not to a separate HTTP service. They do not make the partner call part of the database transaction.

## Predict — three possible observations

**Given:** One row begins `READY, version 7`. Two callers read it. Caller A commits `SUBMITTING, version 8`; caller B tries to update the old version. A sends the external request, but the response is lost. The status cache still shows `READY`.

Which claim can the system safely make?

- **A.** “Settled.” The database claim committed, so the partner must have accepted the settlement.  
  *Not supported.* Local commitment and remote settlement are different effects.
- **B.** “Rejected.” The partner failed to reply, so the partner could not have accepted the request.  
  *Not supported.* Lost responses do not establish rejection.
- **C.** “Submission outcome uncertain.” Don't send the same approved effect again; inquire or reconcile through a separately authorized read.  
  *Supported.* This preserves the boundary between what the consumer knows and what the remote partner may have done.

**Expected response:** C, subject to the declared partner/reconciliation contract. The specific resolution path must exist and be authorized; it must not be invented by the UI.

## Compare — durable state versus fast state

| Evidence source | Can establish | Cannot establish by itself |
|---|---|---|
| Spanner committed claim | One durable local transition under the tested transaction contract | Remote partner acceptance or settlement |
| Memorystore cache | Previously cached status subject to expiry and invalidation rules | Current authoritative settlement state |
| HTTP success | A response meeting the declared response contract was received | Banking reconciliation if the response means only accepted |
| Partner confirmation | What the named partner attested under its contract | All reconciliation obligations unless the proof covers them |

**Failure injection:** Take the cache down, then restart it with outdated data. What should a normal customer read show? Depending on the declared freshness requirement, the service may fetch an authoritative result, show stale status with an honest timestamp, or say it cannot confirm. It must not silently promote an old cache entry into truth.

**Another failure:** Spanner commits but the application process dies before sending. What is the recovery policy? Inspect the explicit state transition and idempotency protocol. A saved `SUBMITTING` record is not permission for an unbounded blind retry.

## Explain — from memory

“Tell me what Spanner can guarantee here and what remains outside the transaction. Then explain why Memorystore is useful without becoming the source of truth. Use the exact point where two callers compete for the claim.”

## Check — code and evidence review

The learner must produce:

1. A truth table for `READY`, `SUBMITTING`, `UNCERTAIN`, `RECONCILED` and `REJECTED`, including the authoritative evidence required to enter each state.
2. A concurrency fixture that proves the second caller cannot send after losing the claim. **Result remains unverified until the fixture actually runs.**
3. A cache-failure fixture that demonstrates the selected freshness policy.
4. An explanation of why the Spanner emulator does **not** prove cloud IAM, TLS, latency or production performance.
5. A modernization argument: could a different authoritative store satisfy this same contract, and what proof would be needed before switching?

**Principal impact:** downstream teams reuse an explicit claim/reconciliation mechanism. They should not have to reinvent ambiguous remote effects or trust a cache as a financial ledger.

**Official basis:** https://docs.cloud.google.com/spanner/docs/transactions ; https://docs.cloud.google.com/spanner/docs/emulator ; https://docs.cloud.google.com/memorystore/docs
