# Lab 01 — Who is allowed to submit the batch?

**Course:** Enterprise Integration & Security · **Level:** Architect / Principal  
**Mechanisms:** OAuth 2.0, OpenID Connect, Apigee OAuthV2, Spring method authorization, identity vs permission  
**Competencies:** PE-01, PE-02, PE-03, PE-06  
**Artifact status:** Complete *teaching design*, not deployed or run.

## What the learner encounters

A store clerk signs in to the settlement application. The browser receives an OpenID Connect ID token and uses an OAuth access token when calling an API through Apigee. One endpoint accepts batches; another reads another store's settlement status.

The product team says, “If Apigee accepts the token, we don't need any more authorization code.” Is that a safe architectural decision?

The learner should recognize that **being authenticated is not the same as being allowed to perform a particular operation**, and that an API gateway's checks do not automatically establish ownership of domain records.

## Explore — read the path

```text
Human user -> identity provider -> browser/client
    -> Apigee API proxy -> Spring service -> batch state
                   |                 |
          token/traffic checks   domain permissions
```

**Reveal 1 — Published specification.** Read the OAuth 2.0 Security Best Current Practice, RFC 9700, sections 2.1 and 2.2. Public clients must use PKCE in authorization-code flow; confidential clients are recommended to use PKCE. Exact registered redirect matching protects this flow. This is a standard, not code from `sfx-website`.

**Reveal 2 — OIDC.** An ID token represents a login/authentication result for its relying party. It should not simply be presented to an arbitrary API as a substitute for a properly validated access token. Identity and API authorization are different contracts.

**Reveal 3 — Illustrative Apigee policy (not deployed).** The following represents a possible Apigee-issued access-token check. Apigee's OAuthV2 policy semantics apply to that product's token model; tokens issued by an external identity provider require an appropriate compatible validation path. Do not copy this fragment into production without designing the full proxy policy.

```xml
<OAuthV2 name="Verify-Settlement-Access">
  <Operation>VerifyAccessToken</Operation>
</OAuthV2>
```

**Reveal 4 — Real Java counterpart.** The `sfx-springboot` repository's `WebSecurityConfiguration.java` and `WorkbenchService.java` show separate HTTP-route and method-security boundaries. Select `@PreAuthorize("hasAuthority('workbench')")` in the existing source reader. Explain that this role requirement is not a settlement-ownership check. It's an example of the additional authorization layer a service may need; the training workload's domain permission is a **proposed** contract, not existing source code.

## Predict — do not reveal the correct answer first

A token was issued for the correct API client and is valid at the gateway. The caller asks for a settlement owned by another store. Which statement is defensible?

- **A.** The token is valid, so the API should return the record.  
  *Feedback:* Token validity alone does not establish authority over a particular record.
- **B.** The gateway can accept the token, but an additional domain permission check may still reject the request.  
  *Feedback:* Correct. Identify who owns that rule and how the decision is observed.
- **C.** The browser's ID token proves permission to read every settlement.  
  *Feedback:* No. The ID token describes authentication of a user to a client; it is not a general resource authorization grant.

**Expected response:** B. The learner must also explain which layer can legitimately know store ownership and how a denied request is represented without leaking record existence.

## Compare — two ownership designs

| | Design A | Design B |
|---|---|---|
| Gateway | Validates supported access token and traffic policy | Same |
| Backend | Trusts any request that gets through | Checks caller's allowed store/batch operation |
| Negative case | Another store's batch may be exposed | Access denied by the owner of the record policy |
| Architectural concern | Gateway validation substituted for domain authorization | Distinct controls with explicit owners |

A correct learner should not conclude that every organization must implement identical checks twice. The design may legitimately delegate domain policy through an admitted centralized policy system, but the authorization contract and enforcement responsibility must remain explicit and tested.

## Explain — from memory

“Describe the difference between a user signing in, an API verifying an access token, and the service deciding whether that user may approve a particular settlement. Where can each mechanism fail?”

After the learner submits, reveal the source and standard passages in the in-app reader with highlighted spans. Never navigate out to GitHub as the only inspection path.

## Check — principal review

1. Name the resource owner and permission needed for the settlement action.
2. Reject both a valid token with insufficient domain permissions and a token with an incorrect audience.
3. Keep secrets out of logs, examples, telemetry and screenshots.
4. Explain why Apigee Quota/SpikeArrest are traffic-protection tools, not authorization substitutes.
5. Provide an API-boundary contract that a new product team can consume without inventing its own OAuth code.

**Evidence to retain:** proposed authorization matrix; pinned policy/spec references; two negative fixtures; a recorded test only if actually executed. **What this does not prove:** any live identity provider, Apigee deployment, cloud IAM policy, or production security assurance.

**Principal impact:** consumer teams can consume a supported sign-in/API gateway foundation while remaining accountable for the domain permissions that protect customers and settlement records.

**Official basis:** https://www.rfc-editor.org/rfc/rfc9700.html ; https://openid.net/specs/openid-connect-core-1_0.html ; https://docs.cloud.google.com/apigee/docs/api-platform/reference/policies/oauthv2-policy
