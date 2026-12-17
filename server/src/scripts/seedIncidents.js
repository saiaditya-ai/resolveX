require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { loadEnv } = require("../config/env");
const { connectDatabase } = require("../config/db");
const User = require("../models/User");
const Ticket = require("../models/Ticket");
const hindsight = require("../services/hindsightService");

const incidents = [
  ["Database connection pool exhaustion", "Payments API", "Production", "Critical", "Database timeouts begin after traffic increases; pooled connections remain checked out.", "MongoDB max pool size reached", "Increased pool bounds and fixed a missing connection release path.", "Resolved"],
  ["Payment API timeout", "Checkout API", "Production", "High", "Third-party payment calls exceed the 10-second gateway timeout.", "Dependency latency and missing cancellation", "Added bounded retries, idempotency keys and a 5-second HTTP timeout.", "Resolved"],
  ["Redis cache connection failure", "Catalog API", "Staging", "High", "Cache misses trigger repeated ECONNREFUSED errors.", "Redis endpoint DNS resolved to the old node", "Updated service discovery and verified Redis TLS hostname.", "Resolved"],
  ["Deployment missing environment variable", "Auth API", "Production", "Critical", "Pod starts repeatedly after deployment but exits during configuration validation.", "JWT_AUDIENCE was absent in the deployment manifest", "Added the variable to the release secret and redeployed.", "Resolved"],
  ["JWT validation failure", "Identity Service", "Production", "Critical", "Valid tokens are rejected after a key rotation.", "Issuer URL mismatch during key cache refresh", "Fixed the issuer configuration and rotated cache metadata.", "Resolved"],
  ["Third-party API rate limiting", "CRM Sync", "Production", "Medium", "Bulk synchronizations receive HTTP 429 responses.", "Fixed retry rate ignored Retry-After", "Added exponential backoff and honored Retry-After.", "Resolved"],
  ["High API latency", "Search API", "Production", "High", "P95 latency rises after a data import.", "Unbounded Elasticsearch wildcard query", "Replaced wildcard terms with indexed filters.", "Resolved"],
  ["Queue backlog", "Notifications Worker", "Production", "Medium", "Message backlog grows while consumer CPU remains low.", "Dead-letter poison messages blocked partition progress", "Moved poison messages to a dead-letter topic and retried consumers.", "Resolved"],
  ["Database timeout after schema migration", "Inventory API", "Staging", "High", "Queries timeout during deployment and table locks remain.", "Migration left an uncommitted lock", "Rolled back migration, added lock timeout, and split deployment.", "Open"],
  ["TLS handshake failure", "Webhook Gateway", "Production", "Critical", "Outbound webhooks fail with certificate verification errors.", "Expired intermediate certificate", "Replaced the certificate chain and verified trust.", "Resolved"],
  ["Memory leak in worker", "Image Processor", "Production", "High", "RSS grows until pods restart.", "Temporary image buffers not released on decode failure", "Closed streams in finally blocks and added heap limits.", "Resolved"],
  ["Authentication rate limit", "Login API", "Production", "Medium", "Legitimate users receive HTTP 429 during office login spikes.", "Per-IP limit too low behind a shared proxy", "Moved throttling to account-aware rate limiting.", "Open"],
  ["Kafka consumer lag", "Event Processor", "Production", "High", "Consumer lag grows continuously and downstream events arrive late.", "Consumers stopped processing due to repeated deserialization failures.", "Paused the poison partition, fixed the producer schema, and restarted consumers.", "Resolved"],
  ["S3 upload failure", "Media Service", "Production", "High", "Large uploads fail after a few minutes with connection reset errors.", "Upload timeout exceeded before multipart completion.", "Enabled multipart upload, increased per-part timeout, and added resumable retries.", "Resolved"],
  ["DNS resolution failure", "Notification API", "Production", "Critical", "Intermittent service discovery failures resolve an external DNS name as NXDOMAIN.", "CoreDNS cache contained stale negative responses.", "Restarted unhealthy CoreDNS pods and reduced negative cache TTL.", "Resolved"],
  ["Certificate expired", "Public Gateway", "Production", "Critical", "HTTPS requests fail validation after the certificate expires.", "Certificate renewal job missed the production cluster.", "Renewed and deployed the certificate chain, then added expiry monitoring.", "Resolved"],
  ["Slow database writes", "Order Service", "Production", "Medium", "Order creation latency rises during evening traffic.", "Table index drift caused repeated full scans.", "Rebuilt the primary index and added write-throughput alerts.", "Resolved"],
  ["OAuth callback mismatch", "Customer Portal", "Production", "High", "Users return to the login page after successful OAuth authorization.", "Redirect URI did not match the deployed domain.", "Updated the provider redirect allowlist and deployment origin.", "Resolved"],
  ["Elasticsearch yellow cluster", "Search API", "Production", "Medium", "Search indexing succeeds but cluster health stays yellow.", "Replica shards had no eligible nodes.", "Added replica capacity and restored shard allocation.", "Resolved"],
  ["Deadlock in inventory update", "Inventory API", "Production", "High", "Concurrent stock updates fail with transaction deadlock errors.", "Transactions acquired table rows in inconsistent order.", "Standardized lock ordering and added bounded retries.", "Resolved"],
  ["Docker image pull failure", "Web Gateway", "Staging", "High", "Kubernetes pods remain in ImagePullBackOff.", "Registry credentials expired after rotation.", "Updated the image pull secret and verified registry scope.", "Resolved"],
  ["Pagination API drift", "Admin Console", "Development", "Low", "Repeated page requests return duplicate records.", "Cursor was calculated from mutable sort fields.", "Added a stable composite cursor and documented pagination behavior.", "Resolved"],
  ["Webhook signature mismatch", "Partner Integrations", "Production", "High", "Partner webhooks are rejected despite matching payloads.", "Signature verifier normalized JSON before hashing.", "Compared raw request bytes before validating the HMAC signature.", "Resolved"],
  ["Clock skew token rejection", "Billing API", "Production", "High", "Short-lived billing tokens are rejected on some hosts.", "Host clocks drifted outside the allowed JWT window.", "Enabled time synchronization and added clock-skew monitoring.", "Resolved"],
  ["Disk space exhaustion", "Log Ingestion", "Production", "Critical", "Log collection stops and ingestion pods enter crash loops.", "Local retention exceeded ephemeral disk capacity.", "Removed unused archives, rotated logs, and expanded storage alerts.", "Resolved"],
  ["N+1 query burst", "Product API", "Production", "High", "Database CPU spikes after product detail pages are cached.", "A new resolver performed one query per product variant.", "Added batching and moved variant lookup into one indexed query.", "Resolved"],
  ["CORS origin rejection", "Reporting UI", "Staging", "Medium", "Browser requests fail while server health checks succeed.", "Deployed frontend origin was absent from the API allowlist.", "Added the staging origin and removed wildcard credentials mode.", "Resolved"],
  ["Worker OOM event", "Video Processor", "Production", "Critical", "Workers are repeatedly OOM-killed during large uploads.", "Video metadata decoding loaded full payloads into memory.", "Streamed processing, bounded buffers, and set pod memory limits.", "Resolved"],
  ["Stale feature flag", "Recommendation API", "Production", "Medium", "Feature behavior differs across replicas.", "Replica cache refreshed on a 24-hour interval.", "Reduced flag cache TTL and added a forced refresh endpoint.", "Open"],
  ["Cold start timeout", "Serverless Reports", "Production", "High", "First report request times out after a quiet period.", "Provisioned capacity was too low and initialization was too slow.", "Added warm-up probes and deferred nonessential startup work.", "Resolved"],
];

async function seed() {
  const config = loadEnv();
  await connectDatabase(config.mongoUri);
  let demo = await User.findOne({ email: "demo@resolveiq.local" });
  if (!demo) {
    const passwordHash = await bcrypt.hash("ResolveIQ-Demo-2026!", 12);
    demo = await User.create({ name: "ResolveIQ Demo", email: "demo@resolveiq.local", passwordHash, role: "Customer", isActive: true });
  }
  let inserted = 0;
  let retained = 0;
  let retainedErrors = 0;
  for (const [title, service, environment, priority, description, rootCause, resolution, status] of incidents) {
    let ticket = await Ticket.findOne({ title, createdBy: demo._id });
    if (!ticket) {
      ticket = await Ticket.create({
        title, service, environment, priority, description, category: "Technical", status,
        isDemo: true,
        createdBy: demo._id,
        rootCause: status === "Resolved" ? rootCause : "",
        resolution: status === "Resolved" ? resolution : "",
        resolutionConfirmed: status === "Resolved",
        resolutionOutcome: status === "Resolved" ? "Resolved" : "",
        resolutionNotes: status === "Resolved" ? "Synthetic demo resolution" : "",
        errorDetails: `Synthetic demo incident: ${title}`,
      });
      inserted++;
    } else if (!ticket.isDemo) {
      ticket.isDemo = true;
      await ticket.save();
    }

    if (ticket.resolutionConfirmed && ticket.status === "Resolved" && !ticket.hindsightRetained) {
      try {
        await hindsight.retain(config, ticket, ticket.id);
        ticket.hindsightRetained = true;
        ticket.hindsightRetainedAt = new Date();
        ticket.memoryActivity.push({
          type: "retain",
          bankId: config.hindsightBankId,
          success: true,
          message: "Synthetic demo resolution retained in Hindsight",
        });
        await ticket.save();
        retained++;
      } catch (error) {
        retainedErrors++;
        ticket.memoryActivity.push({
          type: "retain_error",
          bankId: config.hindsightBankId,
          success: false,
          message: error.message,
        });
        await ticket.save();
      }
    }
  }
  console.log(`ResolveIQ demo seed: ${inserted} synthetic incidents inserted, ${retained} confirmed resolutions retained, ${retainedErrors} retention failures.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("ResolveIQ demo seed failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
