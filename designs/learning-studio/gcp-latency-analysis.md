Sidney, I've analyzed both CSV exports from your GCP Compute Engine API. There is a particularly interesting pattern hiding in this data that wasn't apparent from the original latency chart.

Your infrastructure API performance appears generally stable, but there is a persistent stream of unsuccessful resource lookups that deserves investigation.
1. Infrastructure API health
Project: sidefx-514513 · November 13–27, 2026Estimated API requests309,244

Successful responses86.96%

Resource not found (404)40,316

Service unavailable (503)~2






200 OK — 86.96%404 Not Found — 13.04%
Counts are estimated from hourly request rates, excluding the apparently incomplete final measurement.
Your export contains 337 hourly observations and 40 distinct API methods. Google's underlying metrics measure completed API requests and latency distributions in seconds. 
2. The most interesting discovery: recurring 404 responses
404 responses per hour120
Per minute2

Per day2,880

Hourly variation±0.45



Daily average requests per hour, November 13–26

200 OK404 Not Found

02505007501KNov 13Nov 14Nov 15Nov 16Nov 17Nov 18Nov 19Nov 20Nov 21Nov 22Nov 23Nov 24Nov 25Nov 26















Look at how extraordinarily consistent those 404 responses are.

Every observed hour contains 404 responses. Across the 336 non-terminal hourly observations, the estimated rate ranges from approximately 118 to 121 responses per hour.

This strongly suggests recurring automated activity rather than sporadic human interaction.

Possible explanations include:
- An infrastructure controller checking for a resource.
- A reconciliation process referencing a missing resource.
- An inventory or discovery mechanism.
- An obsolete resource reference.
- An intentional existence check where a 404 is an expected outcome.
We cannot yet determine which explanation is correct.

Something is repeatedly looking for something. We need to discover what, who, and why.
3. Something changed around November 21
November 14–20813/hr
Successful requests

November 21–26783/hr
Successful requests



Successful traffic change

−3.66%

404 traffic change

Effectively unchanged


The successful request rate decreased by approximately 30 requests per hour and established a new baseline.

Interestingly, the 404 traffic remained unchanged.

That suggests a possible change in infrastructure activity, configuration, or controller behavior rather than an increase in failed requests.

I would correlate November 20–21 with deployment records, GKE configuration changes, infrastructure modifications, and service lifecycle events.
4. API method performance
Of the 40 observed API methods:
- 34 have a typical hourly median latency below 150 ms.
- 39 have a typical hourly median latency below 250 ms.
- 30 have measurements in every exported hour.
Here are selected method-level results.
Median of hourly median latenciesMachineTypes.List

229 ms



Zones.List

218 ms



Allocations.AggregatedList

197 ms



RegionForwardingRules.Get

193 ms



Firewalls.List

131 ms



BackendServices.Get

119 ms



Instances.List

99 ms



Disks.List

97 ms



RegionBackendServices.List (beta)

55 ms




These are descriptive summaries of hourly medians, not request-weighted percentiles across the entire period.

Overall, there's no compelling evidence of pervasive API latency degradation.
Two exceptional latency events
Both occurred within compute.v1.AllocationsService.AggregatedList.
Timestamp (CST)	Hourly median latency	Relative to method baseline
Nov 23, 8:00 PM	1,573 ms	8×
Nov 26, 6:00 PM	786 ms	4×

These were the only two method-level hourly medians exceeding 500 ms across 11,318 available latency measurements.

Neither coincided with a recorded 503 response in the same hourly observation.
5. What your infrastructure is actually doing
Every method represented in the latency export is a read-oriented operation.
Operational domain	Methods observed include
Compute	Instances, machine types, instance group managers
Networking	Subnetworks, networks, firewalls
Load balancing	Backend services, forwarding rules, URL maps, proxies
Storage	Disks, regional disks
Security	SSL certificates
Resource discovery	Zones, regions, allocations, resource policies
Health	Health checks

This is consistent with infrastructure discovery, inspection, monitoring, and reconciliation activity.

However, these are control-plane metrics, not direct measurements of your application workloads, VM utilization, or end-user experience.
6. Our next diagnostic investigation
We need one additional dataset to close the most significant evidence gap.

In Google Cloud Monitoring → Metrics Explorer, configure:
Configuration	Value
Resource	Consumed API
Metric	Request count
Service filter	compute.googleapis.com
Response code filter	404
Group by	Method
Alignment period	1 minute
Aligner	Sum
Cross-series aggregation	Sum

Export that dataset.

That should reveal which API methods are producing the recurring 404 responses and give us much better temporal resolution.

For caller identity and resource-level evidence, we can also examine Compute Engine audit logs through Logs Explorer:
protoPayload.serviceName="compute.googleapis.com"
protoPayload.status.code=5


The status code here is the canonical NOT_FOUND code, rather than HTTP 404. Relevant read-operation audit logs may only be available if Data Access logging was enabled. 
7. SRE assessment
Finding	Assessment
API latency	Generally stable
Provider unavailability	Very few recorded events
Recurring 404 responses	Investigate
November 21 traffic shift	Correlate with changes
Allocation lookup latency spikes	Investigate
Application health	Insufficient evidence

This is exactly the kind of real-world learning opportunity your SideFX SRE dashboard should surface.

The dashboard shouldn't merely render Google Cloud metrics. It should help us progress from observation to diagnosis to verified architectural understanding.

We're already doing that with your own infrastructure.