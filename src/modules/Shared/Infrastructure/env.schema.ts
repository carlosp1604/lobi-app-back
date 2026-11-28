import { z } from 'zod'

const CorsOriginsSchema = z
  .string()
  .refine((value) => value.trim() !== '*', {
    message: 'CORS_ORIGINS cannot be * when credentials: true',
  })
  .transform((value) => {
    return value
      .trim()
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== '')
  })
  .refine((arr) => arr.length > 0, {
    message: 'CORS_ORIGINS cannot be empty',
  })

const envBoolean = () => z.preprocess((val) => val === 'true' || val === true, z.boolean())

export const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3000),

    CONTAINER_DB: z.string(),
    CONTAINER_USER: z.string(),
    CONTAINER_PASSWORD: z.string(),

    DATABASE_HOST: z.string(),
    DATABASE_PORT: z.coerce.number().int().positive().default(5432),
    DATABASE_USER: z.string(),
    DATABASE_PASSWORD: z.string(),
    DATABASE_NAME: z.string(),
    DATABASE_LOGGING: envBoolean().optional().default(false),
    DATABASE_SSL: envBoolean().optional().default(false),

    SENTRY_DSN: z.url().optional(),
    SENTRY_ENV: z.string().optional().default('development'),
    SENTRY_RELEASE: z.string().optional(),

    CORS_ORIGINS: CorsOriginsSchema,
    BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(1048576),
    TRUST_PROXY: envBoolean().optional().default(false),
    RATE_MAX: z.coerce.number().int().positive().default(200),
    RATE_WINDOW_MS: z.coerce.number().int().positive().default(60000),

    API_DOCS_TITLE: z.string(),
    API_DOCS_DESCRIPTION: z.string(),
    API_DOCS_VERSION: z.string(),

    AUTH_COOKIE_SECURE: envBoolean().optional().default(false),
    AUTH_COOKIE_DOMAIN: z.string().optional().default(''),
    ACCESS_TTL_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    ACCESS_ISSUER: z.url().default('http://localhost:3000'),
    ACCESS_AUDIENCE: z
      .string()
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid audience')
      .default('lobi-web'),
    ACCESS_SECRET: z.string().trim().min(64, { message: 'ACCESS_SECRET must have at least 64 characters' }),
    REFRESH_TTL_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(7 * 24 * 60 * 60 * 1000),
    SALT_ROUNDS: z.coerce.number().int().positive().default(12),
    HASH_SECRET: z.string().trim().min(32, { message: 'HASH_SECRET must have at least 32 characters' }),
    VERIFICATION_TOKEN_HASH_SECRET: z
      .string()
      .trim()
      .min(32, { message: 'VERIFICATION_TOKEN_HASH_SECRET must have at least 32 characters' }),
    USER_MAX_SESSIONS: z.coerce.number().int().positive().default(6),
    ACCESS_COOKIE_NAME: z.string().trim().nonempty().default('x-access-token'),
    REFRESH_COOKIE_NAME: z.string().trim().nonempty().default('x-refresh-token'),
    INVALIDATED_SESSION_HEADER_NAME: z.string().trim().nonempty().default('x-session-invalidated'),
    VERIFICATION_TOKEN_TTL_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),

    COOKIE_SECRET: z.string().trim().min(64, { message: 'COOKIE_SECRET must has at least 64 characters' }),

    EMAIL_FROM_ADDRESS: z.email().nonoptional(),
    EMAIL_API_TOKEN: z.string().trim().nonempty().nonoptional(),
    EMAIL_API_BASE_URL: z.string().trim().nonempty().nonoptional(),
    EMAIL_APP_NAME: z.string().trim().nonempty().nonoptional(),
    EMAIL_COMPANY_NAME: z.string().trim().nonempty().nonoptional(),

    LOG_PRETTY: envBoolean().optional().default(false),
  })
  .transform((env) => ({
    ...env,
    isProduction: env.NODE_ENV === 'production',
    isTesting: env.NODE_ENV === 'test',
  }))

export type Env = z.infer<typeof EnvSchema>
