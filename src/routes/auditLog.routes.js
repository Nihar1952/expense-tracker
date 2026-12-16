const express = require('express');
const controller = require('../controllers/auditLog.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/constants');
const { listAuditLogsQuerySchema } = require('../validators/auditLog.validator');

const router = express.Router();

router.use(authenticate, authorize(ROLES.MANAGER));

router.get('/', validate(listAuditLogsQuerySchema, 'query'), controller.listAuditLogs);

module.exports = router;
