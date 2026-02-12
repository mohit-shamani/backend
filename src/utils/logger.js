const winston = require('winston');
const path = require('path');

const { combine, timestamp, printf, colorize, errors, json } = winston.format;

// ── Custom log format for console ────────────────────────
const consoleFormat = printf(({ level, message, timestamp, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} [${level}]${stack ? `: ${stack}` : `: ${message}`}${metaStr}`;
});

// ── Create logger ────────────────────────────────────────
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  defaultMeta: { service: 'saas-tenant-api' },
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' })
  ),
  transports: [],
});

// ── Console transport (always active) ────────────────────
logger.add(
  new winston.transports.Console({
    format: combine(colorize(), consoleFormat),
  })
);

// ── File transports (production & staging) ───────────────
if (process.env.NODE_ENV !== 'test') {
  const logDir = path.join(__dirname, '../../logs');

  // All logs
  logger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      format: combine(json()),
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5,
    })
  );

  // Error-only logs
  logger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: combine(json()),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    })
  );
}

// ── HTTP request logger helper ───────────────────────────
logger.stream = {
  write: (message) => {
    logger.http(message.trim());
  },
};

module.exports = logger;
