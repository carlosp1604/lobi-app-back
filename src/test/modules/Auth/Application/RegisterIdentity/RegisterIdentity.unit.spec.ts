/* eslint @typescript-eslint/unbound-method: 0 */
import { mock, mockReset } from 'jest-mock-extended'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { IdentityRepositoryInterface } from '~/src/modules/Auth/Domain/IdentityRepositoryInterface'
import { UserCredentialRepositoryInterface } from '~/src/modules/Auth/Domain/UserCredentialRepositoryInterface'
import { VerificationTokenRepositoryInterface } from '~/src/modules/Auth/Domain/VerificationTokenRepositoryInterface'
import { DomainEventRepositoryInterface } from '~/src/modules/Shared/Domain/DomainEventRepositoryInterface'
import { VerifyTokenService } from '~/src/modules/Auth/Domain/VerifyTokenService'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import { RegisterIdentityApplicationRequestDto } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationRequestDto'
import {
  RegisterIdentityApplicationError,
  RegisterIdentityError,
} from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationError'
import { VerificationTokenDomainException } from '~/src/modules/Auth/Domain/VerificationTokenDomainException'
import { VerificationTokenPurpose } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenPurpose'
import { UserPasswordMother } from '~/src/test/mothers/UserPasswordMother'
import { VerificationTokenValueMother } from '~/src/test/mothers/VerificationTokenValueMother'
import { PasswordHashMother } from '~/src/test/mothers/PasswordHashMother'
import { RegisterIdentity } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentity'
import { IdentityTestBuilder } from '~/src/test/modules/Auth/Domain/IdentityTestBuilder'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { UserCredentialTestBuilder } from '~/src/test/modules/Auth/Domain/UserCredentialTestBuilder'
import { DomainEventTestBuilder } from '~/src/test/modules/Shared/Domain/DomainEventTestBuilder'
import { VerificationTokenTestBuilder } from '~/src/test/modules/Auth/Domain/VerificationTokenTestBuilder'
import { HasherServiceInterface } from '~/src/modules/Auth/Domain/HasherServiceInterface'
import { VerificationToken } from '~/src/modules/Auth/Domain/VerificationToken'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { AuthDomainEventFactory } from '~/src/modules/Auth/Domain/AuthDomainEventFactory'
import { DomainEvent } from '~/src/modules/Shared/Domain/DomainEvent'
import { ClientMetadataResponseTestBuilder } from '~/src/test/modules/Auth/Application/ClientMetadata/ClientMetadataResponseTestBuilder'
import { SharedDomainException } from '~/src/modules/Shared/Domain/SharedDomainException'
import { UserCredentialDomainException } from '~/src/modules/Auth/Domain/UserCredentialDomainException'

describe('RegisterIdentity', () => {
  const mockedIdentityRepository = mock<IdentityRepositoryInterface>()
  const mockedCredentialRepository = mock<UserCredentialRepositoryInterface>()
  const mockedVerificationTokenRepository = mock<VerificationTokenRepositoryInterface>()
  const mockedDomainEventRepository = mock<DomainEventRepositoryInterface>()
  const mockedHasherService = mock<HasherServiceInterface>()
  const mockedVerifyTokenService = mock<VerifyTokenService>()
  const mockedClock = mock<ClockServiceInterface>()
  const mockedIdGenerator = mock<IdGeneratorServiceInterface>()
  const mockedLogger = mock<LoggerServiceInterface>()
  const mockedUnitOfWork = mock<UnitOfWork>()
  const mockedDomainEventFactory = mock<AuthDomainEventFactory>()

  const now = new Date('2026-02-16T20:43:00.000Z')
  const pastDate = new Date(now.getTime() - 3600 * 1000)
  const futureDate = new Date(now.getTime() + 3600 * 1000)
  const fakeContext: TxContext = { __opaque_tx_context: true }

  const validEmail = EmailAddressMother.valid()
  const validPassword = UserPasswordMother.valid()
  const validTokenValue = VerificationTokenValueMother.valid()
  const validVerificationTokenId = IdentifierMother.valid()

  const validIdentityId = IdentifierMother.valid()

  const validPasswordHash = PasswordHashMother.valid()

  let baseRequest: RegisterIdentityApplicationRequestDto
  let verificationTokenBuilder: VerificationTokenTestBuilder
  let successfulSignupEvent: DomainEvent

  const buildUseCase = () => {
    return new RegisterIdentity(
      mockedIdentityRepository,
      mockedCredentialRepository,
      mockedVerificationTokenRepository,
      mockedDomainEventRepository,
      mockedVerifyTokenService,
      mockedHasherService,
      mockedClock,
      mockedUnitOfWork,
      mockedLogger,
      mockedIdGenerator,
      mockedDomainEventFactory,
    )
  }

  beforeEach(() => {
    jest.restoreAllMocks()

    mockReset(mockedIdentityRepository)
    mockReset(mockedCredentialRepository)
    mockReset(mockedVerificationTokenRepository)
    mockReset(mockedDomainEventRepository)
    mockReset(mockedVerifyTokenService)
    mockReset(mockedHasherService)
    mockReset(mockedClock)
    mockReset(mockedLogger)
    mockReset(mockedUnitOfWork)
    mockReset(mockedIdGenerator)
    mockReset(mockedDomainEventFactory)

    successfulSignupEvent = new DomainEventTestBuilder().build()

    baseRequest = {
      email: validEmail.value,
      password: validPassword.value,
      token: validTokenValue.value,
      clientMetadata: new ClientMetadataResponseTestBuilder().build(),
    }

    verificationTokenBuilder = new VerificationTokenTestBuilder()
      .withId(validVerificationTokenId)
      .withEmail(validEmail)
      .withPurpose(VerificationTokenPurpose.createAccount())
      .withExpiresAt(futureDate)
      .withUsedAt(null)

    mockedClock.now.mockReturnValue(now)
    mockedHasherService.hash.mockResolvedValue(validPasswordHash.value)

    mockedUnitOfWork.runInTransaction.mockImplementation(async (work) => {
      return work(fakeContext)
    })

    const expectedVerificationToken = verificationTokenBuilder.build()
    mockedVerificationTokenRepository.findByEmail.mockResolvedValue(expectedVerificationToken)
    mockedVerificationTokenRepository.findByEmailWithLock.mockResolvedValue(verificationTokenBuilder.build())
    mockedVerifyTokenService.verify.mockResolvedValue(true)
    mockedIdentityRepository.checkEmailExists.mockResolvedValue(false)
    mockedDomainEventFactory.createSuccessfulSignupEvent.mockReturnValue(successfulSignupEvent)

    mockedIdGenerator.generateId.mockReturnValueOnce(validIdentityId.value)
  })

  describe('happy path', () => {
    it('should register an active and verified Identity with its credential and consume the verification token', async () => {
      const useCase = buildUseCase()
      const result = await useCase.execute(baseRequest)

      const expectedIdentity = new IdentityTestBuilder()
        .withId(validIdentityId)
        .withEmail(validEmail)
        .withStatus(IdentityStatus.active())
        .withEmailVerifiedAt(now)
        .withCreatedAt(now)
        .withUpdatedAt(now)
        .build()

      const expectedUserCredential = new UserCredentialTestBuilder()
        .withUserId(validIdentityId)
        .withPasswordHash(validPasswordHash)
        .withFailedAttempts(0)
        .withLockedUntil(null)
        .withLastLoginAt(null)
        .withCreatedAt(now)
        .withUpdatedAt(now)
        .build()

      const usedVerificationToken = verificationTokenBuilder.withUsedAt(now).build()

      expect(result).toEqual({ success: true, value: undefined })

      expect(mockedHasherService.hash).toHaveBeenCalledWith(baseRequest.password)
      expect(mockedVerificationTokenRepository.findByEmail).toHaveBeenCalledWith(baseRequest.email)
      expect(mockedVerifyTokenService.verify).toHaveBeenCalledWith(
        expect.objectContaining({ id: validVerificationTokenId }),
        validTokenValue.value,
      )
      expect(mockedUnitOfWork.runInTransaction).toHaveBeenCalledTimes(1)
      expect(mockedVerificationTokenRepository.findByEmailWithLock).toHaveBeenCalledWith(baseRequest.email, fakeContext)
      expect(mockedIdentityRepository.checkEmailExists).toHaveBeenCalledWith(validEmail, fakeContext)
      expect(mockedIdGenerator.generateId).toHaveBeenCalledTimes(1)
      expect(mockedIdentityRepository.save).toHaveBeenCalledWith(expectedIdentity, fakeContext)
      expect(mockedCredentialRepository.save).toHaveBeenCalledWith(expectedUserCredential, fakeContext)
      expect(mockedVerificationTokenRepository.update).toHaveBeenCalledWith(usedVerificationToken, fakeContext)
      expect(mockedDomainEventFactory.createSuccessfulSignupEvent).toHaveBeenCalledWith(
        validIdentityId,
        validEmail,
        baseRequest.clientMetadata.deviceLocation,
        baseRequest.clientMetadata.deviceInfo,
        baseRequest.clientMetadata.userIpHash,
        now,
      )
      expect(mockedDomainEventRepository.save).toHaveBeenCalledWith(successfulSignupEvent, fakeContext)
      expect(mockedLogger.warn).not.toHaveBeenCalled()
    })
  })

  describe('when there are errors', () => {
    describe('when input data is not valid', () => {
      it('should return error when email is invalid', async () => {
        const useCase = buildUseCase()

        const invalidEmail = EmailAddressMother.invalid()
        const expectedDomainErrorMessage = SharedDomainException.invalidEmailAddress(invalidEmail).message

        const result = await useCase.execute({ ...baseRequest, email: invalidEmail })

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.invalidInput([RegisterIdentityError.validationError('email', expectedDomainErrorMessage)]),
        )
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
      })

      it('should return error when token format is invalid', async () => {
        const useCase = buildUseCase()

        const invalidTokenFormat = VerificationTokenValueMother.invalid()
        const expectedDomainErrorMessage = VerificationTokenDomainException.invalidVerificationTokenValue().message

        const result = await useCase.execute({ ...baseRequest, token: invalidTokenFormat })

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.invalidInput([RegisterIdentityError.validationError('token', expectedDomainErrorMessage)]),
        )
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
      })

      it('should return error when password is invalid', async () => {
        const useCase = buildUseCase()

        const invalidPasswordFormat = UserPasswordMother.invalid()
        const expectedDomainErrorMessage = UserCredentialDomainException.invalidPasswordFormat().message

        const result = await useCase.execute({ ...baseRequest, password: invalidPasswordFormat })

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.invalidInput([
            RegisterIdentityError.validationError('password', expectedDomainErrorMessage),
          ]),
        )
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
      })

      it('should return multiple errors when multiple inputs are invalid', async () => {
        const useCase = buildUseCase()

        const invalidEmail = EmailAddressMother.invalid()
        const invalidPassword = UserPasswordMother.invalid()

        const expectedInvalidEmailDomainErrorMessage = SharedDomainException.invalidEmailAddress(invalidEmail).message
        const expectedInvalidPasswordDomainErrorMessage = UserCredentialDomainException.invalidPasswordFormat().message

        const result = await useCase.execute({
          ...baseRequest,
          email: invalidEmail,
          password: invalidPassword,
        })

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.invalidInput([
            RegisterIdentityError.validationError('email', expectedInvalidEmailDomainErrorMessage),
            RegisterIdentityError.validationError('password', expectedInvalidPasswordDomainErrorMessage),
          ]),
        )
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
      })
    })

    describe('when token is not valid (not found, expired, used, incorrect code, incorrect user, incorrect purpose)', () => {
      const asserLoggerCall = (
        expectedErrorMessage: string,
        expectedReason: string,
        expectedToken: VerificationToken,
        extraData?: Record<string, unknown>,
      ) => {
        expect(mockedLogger.warn).toHaveBeenCalledWith('Verification token validation failed', {
          error: expectedErrorMessage,
          reason: expectedReason,
          email: expectedToken.email.value,
          expiresAt: expectedToken.expiresAt,
          usedAt: expectedToken.usedAt,
          purpose: expectedToken.purpose.value,
          verificationTokenId: expectedToken.id.value,
          ...(extraData ? extraData : {}),
        })
      }

      it('should return notFound error when token does not exist', async () => {
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(null)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.tokenNotFound())
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
        expect(mockedUnitOfWork.runInTransaction).not.toHaveBeenCalled()
      })

      it('should return tokenExpired error when token is already expired', async () => {
        const expiredVerificationToken = verificationTokenBuilder.withExpiresAt(pastDate).build()
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(expiredVerificationToken)

        const domainException = VerificationTokenDomainException.alreadyExpired()

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.tokenExpired(domainException.message))
        asserLoggerCall(domainException.message, 'Token has already expired', expiredVerificationToken)
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
      })

      it('should return tokenAlreadyUsed error when token is already used', async () => {
        const usedVerificationToken = verificationTokenBuilder.withUsedAt(pastDate).build()
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(usedVerificationToken)

        const domainException = VerificationTokenDomainException.alreadyUsed()

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.tokenAlreadyUsed(domainException.message))
        asserLoggerCall(domainException.message, 'Token was already used', usedVerificationToken)
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
      })

      it('should return tokenInvalidOwner when token does not belong to user', async () => {
        const anotherEmail = EmailAddressMother.random()
        const verificationToken = verificationTokenBuilder.withEmail(anotherEmail).build()
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(verificationToken)

        const domainException = VerificationTokenDomainException.cannotBeUsedByUser(validEmail.value)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.tokenInvalidOwner(domainException.message))
        asserLoggerCall(domainException.message, 'Token belongs to a different email address', verificationToken, {
          requestEmail: validEmail.value,
        })
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
      })

      it('should return tokenPurposeMismatch when token cannot be used for the current operation', async () => {
        const notAccountCreateVerificationToken = verificationTokenBuilder.withPurpose(VerificationTokenPurpose.resetPassword()).build()
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(notAccountCreateVerificationToken)

        const domainException = VerificationTokenDomainException.cannotBeUsedForPurpose()

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.tokenPurposeMismatch(domainException.message))
        asserLoggerCall(domainException.message, 'Token was not generated for signup', notAccountCreateVerificationToken)
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
      })

      it('should return invalidToken error when cryptographic verification fails', async () => {
        mockedVerifyTokenService.verify.mockResolvedValue(false)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.invalidToken())
        expect(mockedLogger.warn).toHaveBeenCalledWith('Token cryptography verification failed', {
          email: validEmail.value,
          purpose: VerificationTokenPurpose.createAccount().value,
          verificationTokenId: validVerificationTokenId.value,
        })
        expect(mockedIdentityRepository.checkEmailExists).not.toHaveBeenCalled()
        expect(mockedHasherService.hash).not.toHaveBeenCalled()
        expect(mockedUnitOfWork.runInTransaction).not.toHaveBeenCalled()
      })

      it('should throw exception when entity returns a unexpected VerificationTokenDomainException', async () => {
        const verificationToken = verificationTokenBuilder.build()
        mockedVerificationTokenRepository.findByEmail.mockResolvedValue(verificationToken)

        const unhandledDomainError = VerificationTokenDomainException.invalidVerificationTokenValue()
        jest.spyOn(verificationToken, 'validate').mockImplementation(() => {
          return { success: false, error: unhandledDomainError }
        })

        const useCase = buildUseCase()

        await expect(useCase.execute(baseRequest)).rejects.toThrow(unhandledDomainError)
        expect(mockedVerifyTokenService.verify).not.toHaveBeenCalled()
      })
    })

    describe('when the verification token changes concurrently', () => {
      it('should return tokenAlreadyUsed and persist nothing when the token was used concurrently', async () => {
        mockedVerificationTokenRepository.findByEmailWithLock.mockResolvedValue(verificationTokenBuilder.withUsedAt(now).build())

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.tokenAlreadyUsed(VerificationTokenDomainException.alreadyUsed().message),
        )
        expect(mockedVerificationTokenRepository.update).not.toHaveBeenCalled()
        expect(mockedIdentityRepository.save).not.toHaveBeenCalled()
        expect(mockedCredentialRepository.save).not.toHaveBeenCalled()
        expect(mockedDomainEventRepository.save).not.toHaveBeenCalled()
      })

      it('should return invalidToken and persist nothing when the token was replaced concurrently', async () => {
        const replacementToken = verificationTokenBuilder.withId(IdentifierMother.valid()).build()
        mockedVerificationTokenRepository.findByEmailWithLock.mockResolvedValue(replacementToken)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.invalidToken())
        expect(mockedLogger.warn).toHaveBeenCalledWith('Signup rejected', {
          email: validEmail.value,
          verificationTokenId: validVerificationTokenId.value,
          reason: 'Verification token was replaced while the request was being processed',
        })
        expect(mockedVerificationTokenRepository.update).not.toHaveBeenCalled()
        expect(mockedIdentityRepository.save).not.toHaveBeenCalled()
        expect(mockedCredentialRepository.save).not.toHaveBeenCalled()
        expect(mockedDomainEventRepository.save).not.toHaveBeenCalled()
      })

      it('should return invalidToken and persist nothing when the token was deleted concurrently', async () => {
        mockedVerificationTokenRepository.findByEmailWithLock.mockResolvedValue(null)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(RegisterIdentityApplicationError.invalidToken())
        expect(mockedVerificationTokenRepository.update).not.toHaveBeenCalled()
        expect(mockedIdentityRepository.save).not.toHaveBeenCalled()
        expect(mockedCredentialRepository.save).not.toHaveBeenCalled()
        expect(mockedDomainEventRepository.save).not.toHaveBeenCalled()
      })
    })

    describe('when data is duplicated', () => {
      it('should return duplicatedData and persist nothing when the email is already registered', async () => {
        mockedIdentityRepository.checkEmailExists.mockResolvedValue(true)

        const useCase = buildUseCase()
        const result = await useCase.execute(baseRequest)

        expect(result.success).toBe(false)
        expect(result['error']).toStrictEqual(
          RegisterIdentityApplicationError.duplicatedData([RegisterIdentityError.conflictError('email')]),
        )
        expect(mockedLogger.warn).toHaveBeenCalledWith('Signup rejected', {
          email: validEmail.value,
          reason: 'Identity is already registered',
        })
        expect(mockedIdentityRepository.save).not.toHaveBeenCalled()
        expect(mockedCredentialRepository.save).not.toHaveBeenCalled()
        expect(mockedVerificationTokenRepository.update).not.toHaveBeenCalled()
      })
    })

    describe('when infrastructure fails', () => {
      it('should throw error when PasswordHasher fails', async () => {
        const hashingError = new Error('Unexpected hashing failed')

        mockedHasherService.hash.mockImplementation(() => {
          throw hashingError
        })

        const useCase = buildUseCase()
        await expect(useCase.execute(baseRequest)).rejects.toThrow(hashingError)
        expect(mockedUnitOfWork.runInTransaction).not.toHaveBeenCalled()
      })

      it('should throw error when userRepository fails during save', async () => {
        const dbError = new Error('Unexpected DB error inside transaction')

        mockedIdentityRepository.save.mockImplementation(() => {
          throw dbError
        })

        const useCase = buildUseCase()
        await expect(useCase.execute(baseRequest)).rejects.toThrow(dbError)
        expect(mockedCredentialRepository.save).not.toHaveBeenCalled()
      })
    })
  })
})
