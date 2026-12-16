const {
  ROLES,
  EXPENSE_STATUS,
  EXPENSE_CATEGORIES,
  CURRENCIES,
} = require('../config/constants');

const AUDIT_ACTIONS = [EXPENSE_STATUS.APPROVED, EXPENSE_STATUS.REJECTED];

const errorRef = (description) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
    },
  },
});

const objectIdParam = {
  name: 'id',
  in: 'path',
  required: true,
  schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' },
  description: '24-character MongoDB ObjectId',
};

const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Expense Ledger API',
    version: '1.0.0',
    description:
      'Enterprise internal expense ledger API with JWT authentication, role-based access control (RBAC), integer minor-unit money handling, append-only audit logging, and four-eyes segregation-of-duties approval enforcement.',
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local development',
    },
  ],
  tags: [
    { name: 'Health', description: 'Service and database readiness' },
    { name: 'Auth', description: 'Registration, login, and caller profile' },
    { name: 'Expenses', description: 'Expense submission, listing, editing, and review' },
    { name: 'Audit Logs', description: 'Manager-only append-only approval audit trail' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c0' },
          name: { type: 'string', example: 'Alice Employee' },
          email: { type: 'string', format: 'email', example: 'alice@example.com' },
          role: { type: 'string', enum: Object.values(ROLES), example: ROLES.EMPLOYEE },
          isActive: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Expense: {
        type: 'object',
        properties: {
          id: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c1' },
          title: { type: 'string', example: 'Client dinner' },
          description: { type: 'string', example: 'Q3 onboarding dinner' },
          amountMinor: { type: 'integer', example: 25050 },
          amount: { type: 'string', example: '250.50' },
          currency: { type: 'string', enum: CURRENCIES, example: 'INR' },
          category: { type: 'string', enum: EXPENSE_CATEGORIES, example: 'MEALS' },
          expenseDate: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: Object.values(EXPENSE_STATUS), example: EXPENSE_STATUS.PENDING },
          createdBy: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c0' },
          reviewedBy: { type: 'string', nullable: true, example: null },
          reviewedAt: { type: 'string', format: 'date-time', nullable: true, example: null },
          reviewComment: { type: 'string', example: '' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuditLog: {
        type: 'object',
        properties: {
          id: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c2' },
          expense: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c1' },
          performedBy: { type: 'string', example: '66f0c1a2b3c4d5e6f7a8b9c9' },
          action: { type: 'string', enum: AUDIT_ACTIONS, example: EXPENSE_STATUS.APPROVED },
          previousStatus: { type: 'string', enum: Object.values(EXPENSE_STATUS), example: EXPENSE_STATUS.PENDING },
          newStatus: { type: 'string', enum: Object.values(EXPENSE_STATUS), example: EXPENSE_STATUS.APPROVED },
          comment: { type: 'string', example: 'Approved with receipt' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 3 },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              statusCode: { type: 'integer', example: 400 },
              message: { type: 'string', example: 'Validation failed' },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    field: { type: 'string' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        additionalProperties: false,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 100, example: 'Alice Employee' },
          email: { type: 'string', format: 'email', maxLength: 254, example: 'alice@example.com' },
          password: { type: 'string', minLength: 8, maxLength: 72, example: 'Sup3rSecret!' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', format: 'email', maxLength: 254, example: 'alice@example.com' },
          password: { type: 'string', maxLength: 72, example: 'Sup3rSecret!' },
        },
      },
      CreateExpenseRequest: {
        type: 'object',
        required: ['title', 'amount', 'category', 'expenseDate'],
        additionalProperties: false,
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 100, example: 'Client dinner' },
          description: { type: 'string', maxLength: 500, example: 'Q3 onboarding dinner' },
          amount: {
            oneOf: [{ type: 'number', exclusiveMinimum: 0 }, { type: 'string', pattern: '^\\d{1,9}(\\.\\d{1,2})?$' }],
            example: 250.5,
          },
          currency: { type: 'string', enum: CURRENCIES, default: 'INR', example: 'INR' },
          category: { type: 'string', enum: EXPENSE_CATEGORIES, example: 'MEALS' },
          expenseDate: { type: 'string', format: 'date', example: '2026-09-10' },
        },
      },
      UpdateExpenseRequest: {
        type: 'object',
        minProperties: 1,
        additionalProperties: false,
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 100 },
          description: { type: 'string', maxLength: 500 },
          amount: {
            oneOf: [{ type: 'number', exclusiveMinimum: 0 }, { type: 'string', pattern: '^\\d{1,9}(\\.\\d{1,2})?$' }],
          },
          currency: { type: 'string', enum: CURRENCIES },
          category: { type: 'string', enum: EXPENSE_CATEGORIES },
          expenseDate: { type: 'string', format: 'date' },
        },
      },
      ReviewExpenseRequest: {
        type: 'object',
        required: ['decision'],
        additionalProperties: false,
        properties: {
          decision: { type: 'string', enum: AUDIT_ACTIONS, example: EXPENSE_STATUS.APPROVED },
          comment: { type: 'string', maxLength: 500, example: 'Approved with receipt' },
        },
      },
    },
  },
  paths: {
    '/api/v1/health': {
      get: {
        tags: ['Health'],
        summary: 'Health and database readiness check',
        responses: {
          200: {
            description: 'Service and database are UP',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        status: { type: 'string', example: 'UP' },
                        service: { type: 'string', example: 'expense-ledger-api' },
                        database: { type: 'string', example: 'UP' },
                        timestamp: { type: 'string', format: 'date-time' },
                        uptime: { type: 'string', example: '42s' },
                      },
                    },
                  },
                },
              },
            },
          },
          503: errorRef('Database unavailable (DEGRADED)'),
        },
      },
    },
    '/api/v1/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new employee account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RegisterRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Employee account created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: { user: { $ref: '#/components/schemas/User' } },
                    },
                  },
                },
              },
            },
          },
          400: errorRef('Validation failed or forbidden field such as role'),
          409: errorRef('Email already registered'),
          429: errorRef('Too many auth attempts'),
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate and receive a JWT access token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Login succeeded',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        token: { type: 'string' },
                        tokenType: { type: 'string', example: 'Bearer' },
                        expiresIn: { type: 'string', example: '1h' },
                        user: { $ref: '#/components/schemas/User' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: errorRef('Validation failed'),
          401: errorRef('Invalid email or password'),
          429: errorRef('Too many login attempts'),
        },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Authenticated user profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: { user: { $ref: '#/components/schemas/User' } },
                    },
                  },
                },
              },
            },
          },
          401: errorRef('Missing, invalid, or expired token'),
          429: errorRef('Rate limit exceeded'),
        },
      },
    },
    '/api/v1/expenses': {
      post: {
        tags: ['Expenses'],
        summary: 'Create a new PENDING expense',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateExpenseRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Expense created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Expense' },
                  },
                },
              },
            },
          },
          400: errorRef('Validation failed'),
          401: errorRef('Authentication required'),
          429: errorRef('Rate limit exceeded'),
        },
      },
      get: {
        tags: ['Expenses'],
        summary: 'List expenses (employees see own; managers see all)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(EXPENSE_STATUS) } },
          { name: 'category', in: 'query', schema: { type: 'string', enum: EXPENSE_CATEGORIES } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'oldest'], default: 'newest' } },
        ],
        responses: {
          200: {
            description: 'Paginated list of expenses',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Expense' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: errorRef('Invalid query parameters'),
          401: errorRef('Authentication required'),
          429: errorRef('Rate limit exceeded'),
        },
      },
    },
    '/api/v1/expenses/{id}': {
      get: {
        tags: ['Expenses'],
        summary: 'Get a single expense by ID',
        security: [{ bearerAuth: [] }],
        parameters: [objectIdParam],
        responses: {
          200: {
            description: 'Expense found',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Expense' },
                  },
                },
              },
            },
          },
          400: errorRef('Invalid expense ID'),
          401: errorRef('Authentication required'),
          404: errorRef('Expense not found or not accessible'),
          429: errorRef('Rate limit exceeded'),
        },
      },
      patch: {
        tags: ['Expenses'],
        summary: 'Update a PENDING expense (owner only)',
        security: [{ bearerAuth: [] }],
        parameters: [objectIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateExpenseRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Expense updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Expense' },
                  },
                },
              },
            },
          },
          400: errorRef('Validation failed'),
          401: errorRef('Authentication required'),
          404: errorRef('Expense not found or not owned by caller'),
          409: errorRef('Expense is no longer PENDING or concurrent edit conflict'),
          429: errorRef('Rate limit exceeded'),
        },
      },
    },
    '/api/v1/expenses/{id}/review': {
      patch: {
        tags: ['Expenses'],
        summary: 'Approve or reject a PENDING expense (manager only, four-eyes enforced)',
        security: [{ bearerAuth: [] }],
        parameters: [objectIdParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ReviewExpenseRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Expense reviewed and audit log recorded',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/Expense' },
                  },
                },
              },
            },
          },
          400: errorRef('Validation failed or missing rejection comment'),
          401: errorRef('Authentication required'),
          403: errorRef('Manager role required or four-eyes self-review violation'),
          404: errorRef('Expense not found'),
          409: errorRef('Expense already reviewed or concurrent review conflict'),
          429: errorRef('Rate limit exceeded'),
        },
      },
    },
    '/api/v1/audit-logs': {
      get: {
        tags: ['Audit Logs'],
        summary: 'List approval/rejection audit logs (manager only)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
          { name: 'expenseId', in: 'query', schema: { type: 'string', pattern: '^[0-9a-fA-F]{24}$' } },
          { name: 'action', in: 'query', schema: { type: 'string', enum: AUDIT_ACTIONS } },
        ],
        responses: {
          200: {
            description: 'Paginated audit logs ordered newest first',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'array', items: { $ref: '#/components/schemas/AuditLog' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: errorRef('Invalid query parameters'),
          401: errorRef('Authentication required'),
          403: errorRef('Manager role required'),
          429: errorRef('Rate limit exceeded'),
        },
      },
    },
  },
};

module.exports = openapiSpec;
