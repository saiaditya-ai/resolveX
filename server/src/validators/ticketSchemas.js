const { z } = require("zod");
const { CATEGORIES, PRIORITIES, STATUSES } = require("../constants/tickets");

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Ticket ID must be a MongoDB ObjectId");
const MAX_SKIP = 5000;

function boundedPagination(schema) {
  return schema.superRefine(({ page, limit }, context) => {
    if ((page - 1) * limit > MAX_SKIP) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["page"],
        message: `Pagination offset cannot exceed ${MAX_SKIP} records`,
      });
    }
  });
}

const paginationQuery = boundedPagination(z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict());
const ticketListQuery = boundedPagination(z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  category: z.enum(CATEGORIES).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(["createdAt", "updatedAt", "priority", "status", "title"]).default("updatedAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
}).strict());
const createTicketSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(10).max(10000),
    category: z.enum(CATEGORIES),
    priority: z.enum(PRIORITIES),
    service: z.string().trim().min(1).max(120).optional(),
    environment: z.enum(["Development", "Staging", "Production"]).optional(),
    errorDetails: z.string().trim().max(5000).optional(),
  }).strict(),
});
const ticketIdSchema = z.object({ params: z.object({ id: objectId }) });
const statusSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ status: z.enum(STATUSES) }).strict(),
});
const assignmentSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ agentId: objectId.nullable() }).strict(),
});
const ticketHistorySchema = z.object({
  params: z.object({ id: objectId }),
  query: paginationQuery,
});
const commentSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({ body: z.string().trim().min(1).max(5000) }).strict(),
});
const resolveTicketSchema = z.object({
  params: z.object({ id: objectId }),
  body: z.object({
    outcome: z.enum(["Resolved", "Not resolved"]),
    rootCause: z.string().trim().max(5000).optional(),
    resolution: z.string().trim().max(10000).optional(),
    notes: z.string().trim().max(5000).optional(),
  }).strict(),
});
const ticketListSchema = z.object({
  query: ticketListQuery,
});

module.exports = {
  objectId,
  createTicketSchema,
  ticketIdSchema,
  statusSchema,
  assignmentSchema,
  ticketHistorySchema,
  commentSchema,
  ticketListSchema,
  resolveTicketSchema,
};
