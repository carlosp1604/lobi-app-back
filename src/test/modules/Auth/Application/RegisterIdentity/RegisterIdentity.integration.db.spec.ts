import { QueryRunner } from 'typeorm'
import { withTransaction } from '~/src/test/utils/withTransaction'
import { mock, mockReset } from 'jest-mock-extended'
import { UserPasswordMother } from '~/src/test/mothers/UserPasswordMother'
import { IdentityDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/IdentityDatabaseHelper'
import { UserCredentialDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/UserCredentialDatabaseHelper'
import { VerificationTokenDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/VerificationTokenDatabaseHelper'
import { DomainEventDatabaseHelper } from '~/src/test/modules/Shared/Infrastructure/DomainEventDatabaseHelper'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { HmacHasherService } from '~/src/modules/Auth/Infrastructure/Services/HmacHasherService'
import { BCryptHasherService } from '~/src/modules/Auth/Infrastructure/Services/BCryptHasherService'
import { env } from '~/src/modules/Shared/Infrastructure/env.loader'
import { NodeIdGeneratorService } from '~/src/modules/Shared/Infrastructure/Services/NodeIdGeneratorService'
import { LoggerServiceMock } from '~/src/test/utils/LoggerServiceMock'
import { VerifyTokenService } from '~/src/modules/Auth/Domain/VerifyTokenService'
import { ClockServiceMock } from '~/src/test/utils/ClockServiceMock'
import { PostgreSqlIdentityRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlIdentityRepository'
import { PostgreSqlUserCredentialRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlUserCredentialRepository'
import { PostgreSqlVerificationTokenRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlVerificationTokenRepository'
import { PostgreSqlDomainEventRepository } from '~/src/modules/Shared/Infrastructure/PostgreSqlDomainEventRepository'
import { RegisterIdentity } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentity'
import { TypeOrmUnitOfWork } from '~/src/modules/Shared/Infrastructure/TypeOrmUnitOfWork'
import { VerificationTokenValueMother } from '~/src/test/mothers/VerificationTokenValueMother'
import { makeRawVerificationToken } from '~/src/test/modules/Auth/Infrastructure/VerificationTokenRawTestMaker'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'
import { VerificationTokenPurpose } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenPurpose'
import { VerificationTokenRawModel } from '~/src/modules/Auth/Infrastructure/Entities/verification-token.entity'
import { RegisterIdentityApplicationRequestDto } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationRequestDto'
import { DomainEventAggregateType } from '~/src/modules/Shared/Domain/ValueObject/DomainEventAggregateType'
import { DomainEventName } from '~/src/modules/Shared/Domain/ValueObject/DomainEventName'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityRawModel } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'
import { makeRawIdentity } from '~/src/test/modules/Auth/Infrastructure/IdentityRawTestMaker'
import {
  RegisterIdentityApplicationError,
  RegisterIdentityError,
} from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationError'
import { AuthDomainEventFactory } from '~/src/modules/Auth/Domain/AuthDomainEventFactory'
import { ClientMetadataResponseTestBuilder } from '~/src/test/modules/Auth/Application/ClientMetadata/ClientMetadataResponseTestBuilder'

describe('RegisterIdentity', () => {
  const now = new Date('2026-02-17T12:00:00Z')

  const userPassword = UserPasswordMother.valid()
  const userEmail = EmailAddressMother.valid()
  const anotherUserEmail = EmailAddressMother.random()
  const tokenValue = VerificationTokenValueMother.valid()

  let userDatabaseHelper: IdentityDatabaseHelper
  let userCredentialDatabaseHelper: UserCredentialDatabaseHelper
  let verificationTokenDatabaseHelper: VerificationTokenDatabaseHelper
  let domainEventDatabaseHelper: DomainEventDatabaseHelper

  let existingRawToken: VerificationTokenRawModel
  let existingRawUser: IdentityRawModel
  let baseRequest: RegisterIdentityApplicationRequestDto

  let runner: QueryRunner

  withTransaction((queryRunner) => {
    runner = queryRunner
  })

  const mockedResolver = mock<TypeOrmManagerResolver>()

  const passwordHasher = new BCryptHasherService(env.SALT_ROUNDS)
  const tokenHasher = new HmacHasherService(env.VERIFICATION_TOKEN_HASH_SECRET)
  const idGenerator = new NodeIdGeneratorService()
  const authDomainEventFactory = new AuthDomainEventFactory(idGenerator)
  const loggerService = new LoggerServiceMock()
  const verifyTokenService = new VerifyTokenService(tokenHasher)

  beforeEach(async () => {
    mockReset(mockedResolver)

    mockedResolver.resolve.mockReturnValue(runner.manager)

    userDatabaseHelper = new IdentityDatabaseHelper(runner.manager)
    userCredentialDatabaseHelper = new UserCredentialDatabaseHelper(runner.manager)
    verificationTokenDatabaseHelper = new VerificationTokenDatabaseHelper(runner.manager)
    domainEventDatabaseHelper = new DomainEventDatabaseHelper(runner.manager)

    const tokenHash = await tokenHasher.hash(tokenValue.value)

    existingRawToken = makeRawVerificationToken({
      email: userEmail.value,
      token_hash: tokenHash,
      purpose: VerificationTokenPurpose.createAccount().value,
      expires_at: new Date(now.getTime() + 3600),
      created_at: now,
      used_at: null,
    })

    existingRawUser = makeRawIdentity({ email: anotherUserEmail.value })

    baseRequest = {
      email: userEmail.value,
      password: userPassword.value,
      token: tokenValue.value,
      clientMetadata: new ClientMetadataResponseTestBuilder().build(),
    }
  })

  const buildUseCase = () => {
    return new RegisterIdentity(
      new PostgreSqlIdentityRepository(mockedResolver),
      new PostgreSqlUserCredentialRepository(mockedResolver),
      new PostgreSqlVerificationTokenRepository(mockedResolver),
      new PostgreSqlDomainEventRepository(mockedResolver),
      verifyTokenService,
      passwordHasher,
      new ClockServiceMock(now),
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      new TypeOrmUnitOfWork(global.dataSource),
      loggerService,
      idGenerator,
      authDomainEventFactory,
    )
  }

  const runTestWithCount = async (
    requestDto: RegisterIdentityApplicationRequestDto,
    expectedCounts: {
      identities: { before: number; after: number }
      credentials: { before: number; after: number }
      events: { before: number; after: number }
      tokens: { before: number; after: number }
    },
  ) => {
    const useCase = buildUseCase()

    const usersBefore = await userDatabaseHelper.count()
    const credentialsBefore = await userCredentialDatabaseHelper.count()
    const eventsBefore = await domainEventDatabaseHelper.count()
    const tokensBefore = await verificationTokenDatabaseHelper.count()

    const result = await useCase.execute(requestDto)

    const usersAfter = await userDatabaseHelper.count()
    const credentialsAfter = await userCredentialDatabaseHelper.count()
    const eventsAfter = await domainEventDatabaseHelper.count()
    const tokensAfter = await verificationTokenDatabaseHelper.count()

    expect(usersBefore).toEqual(expectedCounts.identities.before)
    expect(usersAfter).toEqual(expectedCounts.identities.after)
    expect(credentialsBefore).toEqual(expectedCounts.credentials.before)
    expect(credentialsAfter).toEqual(expectedCounts.credentials.after)
    expect(eventsBefore).toEqual(expectedCounts.events.before)
    expect(eventsAfter).toEqual(expectedCounts.events.after)
    expect(tokensBefore).toEqual(expectedCounts.tokens.before)
    expect(tokensAfter).toEqual(expectedCounts.tokens.after)

    return result
  }

  describe('happy path', () => {
    beforeEach(async () => {
      await verificationTokenDatabaseHelper.save(existingRawToken)
      await userDatabaseHelper.save(existingRawUser)
    })

    it('should save the identity, its credential and the event, and mark the token as used', async () => {
      const result = await runTestWithCount(baseRequest, {
        identities: { before: 1, after: 2 },
        credentials: { before: 0, after: 1 },
        events: { before: 0, after: 1 },
        tokens: { before: 1, after: 1 },
      })

      expect(result).toEqual({ success: true, value: undefined })

      const createdIdentity = await userDatabaseHelper.findByEmail(userEmail.value)
      expect(createdIdentity).not.toBeNull()
      expect(createdIdentity!.status).toBe(IdentityStatus.active().value)
      expect(createdIdentity!.email_verified_at).toEqual(now)

      const credential = await userCredentialDatabaseHelper.findUserCredential(createdIdentity!.id)
      expect(credential).not.toBeNull()
      const isPasswordCorrect = await passwordHasher.compare(userPassword.value, credential!.password_hash)
      expect(isPasswordCorrect).toBe(true)

      const updatedToken = await verificationTokenDatabaseHelper.findOneByEmail(userEmail.value)
      expect(updatedToken!.used_at).toEqual(now)

      const events = await domainEventDatabaseHelper.findByAggregateTypeAndId(
        createdIdentity!.id,
        DomainEventAggregateType.user().value,
      )
      expect(events.length).toBe(1)
      expect(events[0].name).toBe(DomainEventName.successfulSignup().value)

      const existingIdentity = await userDatabaseHelper.findByEmail(anotherUserEmail.value)
      expect(existingIdentity).not.toBeNull()
    })
  })

  describe('when data is duplicated', () => {
    beforeEach(async () => {
      await userDatabaseHelper.save(existingRawUser)
    })

    it('should return error and not save anything when email is duplicated', async () => {
      await verificationTokenDatabaseHelper.save({ ...existingRawToken, email: existingRawUser.email })

      const requestWithDuplicatedEmail = { ...baseRequest, email: existingRawUser.email }

      const result = await runTestWithCount(requestWithDuplicatedEmail, {
        identities: { before: 1, after: 1 },
        credentials: { before: 0, after: 0 },
        events: { before: 0, after: 0 },
        tokens: { before: 1, after: 1 },
      })

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(
        RegisterIdentityApplicationError.duplicatedData([RegisterIdentityError.conflictError('email')]),
      )

      const token = await verificationTokenDatabaseHelper.findOneByEmail(existingRawUser.email)
      expect(token!.used_at).toBeNull()
    })
  })
})
