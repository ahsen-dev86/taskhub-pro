import * as Joi from 'joi';

/**
 * Fail fast on boot if the environment is incomplete,
 * instead of failing later with a confusing runtime error.
 */
export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  // trim(): values pasted into a host's dashboard often carry a stray
  // space or line break, which would otherwise fail the uri check.
  MONGODB_URI: Joi.string().trim().uri().required(),
  JWT_ACCESS_SECRET: Joi.string().trim().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().trim().min(16).required(),
  JWT_ACCESS_TTL: Joi.string().default('15m'),
  JWT_REFRESH_TTL: Joi.string().default('7d'),
  // Comma-separated list of allowed browser origins
  CLIENT_ORIGIN: Joi.string().trim().default('http://localhost:5173'),
  // Number of proxies in front of the API (0 locally, usually 1 when hosted)
  TRUST_PROXY: Joi.number().integer().min(0).default(0),
});
