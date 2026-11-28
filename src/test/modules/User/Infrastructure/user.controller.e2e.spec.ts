import request from 'supertest'
import { DataSource } from 'typeorm'
import fastifyCookie from '@fastify/cookie'
import { Test, TestingModule } from '@nestjs/testing'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { DatabaseModule } from '~/src/db/database.module'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserRoleMother } from '~/src/test/mothers/UserRoleMother'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { env } from '~/src/modules/Shared/Infrastructure/env.loader'
import { UserModule } from '~/src/modules/User/Infrastructure/user.module'
import { ValidUserRoles } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'
import { LoggerModule } from '~/src/modules/Shared/Infrastructure/logger.module'
import { SharedModule } from '~/src/modules/Shared/Infrastructure/shared.module'
import { ContextModule } from '~/src/modules/Shared/Infrastructure/context.module'
import { UNAUTHORIZED_ACCESS } from '~/src/modules/Shared/Infrastructure/ApiCodes'
import { validationPipe } from '~/src/modules/Shared/Infrastructure/global-validation.pipe'
import { SentryExceptionFilter } from '~/src/modules/Shared/Infrastructure/sentry-exception.filter'
import { JWTokenGeneratorApplicationService } from '~/src/modules/Auth/Infrastructure/Services/JWTokenGeneratorApplicationService'
import {
  CREATE_USER_PROFILE_ALREADY_EXISTS,
  CREATE_USER_PROFILE_DUPLICATED_DATA,
  CREATE_USER_PROFILE_INVALID_INPUT,
  GET_CURRENT_USER_USER_NOT_FOUND,
} from '~/src/modules/User/Infrastructure/ApiCodes'

describe('UserController', () => {
  let app: NestFastifyApplication
  let dataSource: DataSource
  let accessCookieName: string

  const tokenGenerator = new JWTokenGeneratorApplicationService(env.ACCESS_SECRET, env.ACCESS_ISSUER, env.ACCESS_AUDIENCE)

  beforeAll(async () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    dataSource = global.dataSource

    const moduleFixture: TestingModule = await Test.createTestingModule({
      providers: [SentryExceptionFilter],
      imports: [
        await ConfigModule.forRoot({ isGlobal: true, load: [() => env] }),
        ContextModule,
        LoggerModule,
        SharedModule,
        DatabaseModule,
        UserModule,
      ],
    })
      .overrideProvider(DataSource)
      .useValue(dataSource)
      .compile()

    app = moduleFixture.createNestApplication<NestFastifyApplication>(new FastifyAdapter())

    app.useGlobalPipes(validationPipe)
    app.useGlobalFilters(app.get(SentryExceptionFilter))
    await app.register(fastifyCookie)
    await app.init()

    await app.getHttpAdapter().getInstance().ready()

    accessCookieName = app.get(ConfigService).get<string>('ACCESS_COOKIE_NAME', { infer: true })!
  })

  afterEach(async () => {
    const tableNames = dataSource.entityMetadatas.map((entity) => `"${entity.tableName}"`).join(', ')

    await dataSource.query(`TRUNCATE ${tableNames} RESTART IDENTITY CASCADE;`)
  })

  afterAll(async () => {
    await app.close()
  })

  const accessCookieFor = async (identityId: string) => {
    const now = new Date()
    const accessToken = await tokenGenerator.generateAccessToken(
      identityId,
      IdentifierMother.valid().value,
      new Date(now.getTime() + 3600 * 1000),
      now,
    )

    return `${accessCookieName}=${accessToken}`
  }

  const validPayload = () => ({
    username: UserUsernameMother.random().value,
    name: UserNameMother.valid().value,
    requestedRole: UserRoleMother.sportsman().value,
  })

  describe('POST /users (onboarding)', () => {
    it('should create the profile of the authenticated identity', async () => {
      const identityId = IdentifierMother.valid().value
      const payload = validPayload()
      const cookie = await accessCookieFor(identityId)

      await request(app.getHttpServer()).post('/users').set('Cookie', cookie).send(payload).expect(204)

      await request(app.getHttpServer())
        .get('/users/me')
        .set('Cookie', cookie)
        .expect(200)
        .expect((response) => {
          expect(response.body).toEqual({
            id: identityId,
            name: payload.name,
            username: payload.username,
            role: payload.requestedRole,
            imageUrl: null,
          })
        })
    })

    it('should return 401 when there is no access token', async () => {
      await request(app.getHttpServer())
        .post('/users')
        .send(validPayload())
        .expect(401)
        .expect((response) => {
          expect(response.body.response.code).toEqual(UNAUTHORIZED_ACCESS)
        })
    })

    it('should return 422 when the requested role is admin', async () => {
      const cookie = await accessCookieFor(IdentifierMother.valid().value)

      await request(app.getHttpServer())
        .post('/users')
        .set('Cookie', cookie)
        .send({ ...validPayload(), requestedRole: ValidUserRoles.ADMIN })
        .expect(422)
        .expect((response) => {
          expect(response.body.response.code).toEqual(CREATE_USER_PROFILE_INVALID_INPUT)
        })
    })

    it('should return 409 when the username is already taken', async () => {
      const payload = validPayload()

      await request(app.getHttpServer())
        .post('/users')
        .set('Cookie', await accessCookieFor(IdentifierMother.valid().value))
        .send(payload)
        .expect(204)

      await request(app.getHttpServer())
        .post('/users')
        .set('Cookie', await accessCookieFor(IdentifierMother.valid().value))
        .send(payload)
        .expect(409)
        .expect((response) => {
          expect(response.body.response.code).toEqual(CREATE_USER_PROFILE_DUPLICATED_DATA)
        })
    })

    it('should return 409 when the identity already completed the onboarding', async () => {
      const cookie = await accessCookieFor(IdentifierMother.valid().value)

      await request(app.getHttpServer()).post('/users').set('Cookie', cookie).send(validPayload()).expect(204)

      await request(app.getHttpServer())
        .post('/users')
        .set('Cookie', cookie)
        .send(validPayload())
        .expect(409)
        .expect((response) => {
          expect(response.body.response.code).toEqual(CREATE_USER_PROFILE_ALREADY_EXISTS)
        })
    })
  })

  describe('GET /users/me', () => {
    it('should return 404 when the identity has not completed the onboarding', async () => {
      await request(app.getHttpServer())
        .get('/users/me')
        .set('Cookie', await accessCookieFor(IdentifierMother.valid().value))
        .expect(404)
        .expect((response) => {
          expect(response.body.response.code).toEqual(GET_CURRENT_USER_USER_NOT_FOUND)
        })
    })

    it('should return 401 when there is no access token', async () => {
      await request(app.getHttpServer()).get('/users/me').expect(401)
    })
  })
})
