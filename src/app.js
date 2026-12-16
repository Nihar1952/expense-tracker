const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const config = require('./config/env');
const openapiSpec = require('./docs/openapi');
const healthRoutes = require('./routes/health.routes');
const expenseRoutes = require('./routes/expense.routes');
const auditLogRoutes = require('./routes/auditLog.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const authRoutes = require('./routes/auth.routes');
const { apiLimiter } = require('./middleware/rateLimiter');

const app = express();

/* ---------- Security ---------- */
app.use(helmet());
app.use(cors({
  origin: config.corsOrigin,
  credentials: true,
}));

/* ---------- Body parsing ---------- */
// The 10kb cap blocks oversized-payload denial-of-service attempts.
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

/* ---------- Logging ---------- */
app.use(
  morgan(config.isProduction ? 'combined' : 'dev', {
    skip: () => config.nodeEnv === 'test',
  })
);

/* ---------- Routes ---------- */
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1', apiLimiter);                 
app.use('/api/v1/auth', authRoutes); 
app.use('/api/v1/expenses', expenseRoutes);  
app.use('/api/v1/audit-logs', auditLogRoutes);

/* ---------- Docs ---------- */
app.get('/api-docs.json', (req, res) => {
  res.status(200).json(openapiSpec);
});
app.use(
  '/api-docs',
  helmet.contentSecurityPolicy({
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", "'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:'],
      'upgrade-insecure-requests': null,
    },
  }),
  swaggerUi.serve,
  swaggerUi.setup(openapiSpec)
);

/* ---------- Error handling (MUST be last) ---------- */
app.use(notFound);
app.use(errorHandler);

module.exports = app;