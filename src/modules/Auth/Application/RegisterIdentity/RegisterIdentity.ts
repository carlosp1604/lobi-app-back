import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { PasswordHash } from '~/src/modules/Auth/Domain/ValueObject/PasswordHash'
import { UserPassword } from '~/src/modules/Auth/Domain/ValueObject/UserPassword'
import { UserCredential } from '~/src/modules/Auth/Domain/UserCredential'
import { VerificationToken } from '~/src/modules/Auth/Domain/VerificationToken'
import { VerifyTokenService } from '~/src/modules/Auth/Domain/VerifyTokenService'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { Result, success, fail } from '~/src/modules/Shared/Domain/Result'
import { HasherServiceInterface } from '~/src/modules/Auth/Domain/HasherServiceInterface'
import { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import { VerificationTokenValue } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenValue'
import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { IdentityRepositoryInterface } from '~/src/modules/Auth/Domain/IdentityRepositoryInterface'
import { VerificationTokenPurpose } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenPurpose'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { DomainEventRepositoryInterface } from '~/src/modules/Shared/Domain/DomainEventRepositoryInterface'
import { RegisterIdentityApplicationRequestDto } from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationRequestDto'
import { VerificationTokenDomainException } from '~/src/modules/Auth/Domain/VerificationTokenDomainException'
import { UserCredentialRepositoryInterface } from '~/src/modules/Auth/Domain/UserCredentialRepositoryInterface'
import { VerificationTokenRepositoryInterface } from '~/src/modules/Auth/Domain/VerificationTokenRepositoryInterface'
import {
  RegisterIdentityApplicationError,
  RegisterIdentityError,
} from '~/src/modules/Auth/Application/RegisterIdentity/RegisterIdentityApplicationError'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { AuthDomainEventFactory } from '~/src/modules/Auth/Domain/AuthDomainEventFactory'

type ValidatedRegisterIdentityInput = {
  email: EmailAddress
  tokenValue: VerificationTokenValue
  password: UserPassword
}

export class RegisterIdentity {
  constructor(
    private readonly identityRepository: IdentityRepositoryInterface,
    private readonly credentialRepository: UserCredentialRepositoryInterface,
    private readonly verificationTokenRepository: VerificationTokenRepositoryInterface,
    private readonly domainEventRepository: DomainEventRepositoryInterface,
    private readonly verifyTokenService: VerifyTokenService,
    private readonly hasherService: HasherServiceInterface,
    private readonly clockService: ClockServiceInterface,
    private readonly unitOfWork: UnitOfWork,
    private readonly loggerService: LoggerServiceInterface,
    private readonly idGeneratorService: IdGeneratorServiceInterface,
    private readonly authDomainEventFactory: AuthDomainEventFactory,
  ) {}

  public async execute(request: RegisterIdentityApplicationRequestDto): Promise<Result<void, RegisterIdentityApplicationError>> {
    const now = this.clockService.now()

    const inputValidationResult = this.validateInput(request)
    if (!inputValidationResult.success) {
      return inputValidationResult
    }

    const { email, password, tokenValue } = inputValidationResult.value

    const { deviceInfo, userIpHash, deviceLocation } = request.clientMetadata

    const verifyTokenResult = await this.findAndVerifyToken(email, tokenValue, now)

    if (!verifyTokenResult.success) {
      return verifyTokenResult
    }

    const verificationToken = verifyTokenResult.value

    // Password hashing is expensive, so it only runs once the verification code has been proven valid
    const passwordHashString = await this.hasherService.hash(password.value)
    const passwordHash = PasswordHash.fromString(passwordHashString)

    return this.unitOfWork.runInTransaction(async (context: TxContext) => {
      const lockTokenResult = await this.lockAndRevalidateToken(verificationToken, email, now, context)

      if (!lockTokenResult.success) {
        return lockTokenResult
      }

      const lockedVerificationToken = lockTokenResult.value

      // The token row lock serializes concurrent signups for the same email, so this check cannot race
      const emailExists = await this.identityRepository.checkEmailExists(email, context)

      if (emailExists) {
        this.loggerService.warn('Signup rejected', {
          email: email.value,
          reason: 'Identity is already registered',
        })

        return fail(RegisterIdentityApplicationError.duplicatedData([RegisterIdentityError.conflictError('email')]))
      }

      lockedVerificationToken.markAsUsed(now, email, VerificationTokenPurpose.createAccount())

      const identityId = Identifier.create(this.idGeneratorService.generateId())
      const identity = Identity.create(identityId, email, now)

      const userCredential = UserCredential.create(identityId, passwordHash, now)

      const domainEvent = this.authDomainEventFactory.createSuccessfulSignupEvent(
        identity.id,
        identity.email,
        deviceLocation,
        deviceInfo,
        userIpHash,
        now,
      )

      await this.identityRepository.save(identity, context)
      await this.credentialRepository.save(userCredential, context)
      await this.verificationTokenRepository.update(lockedVerificationToken, context)
      await this.domainEventRepository.save(domainEvent, context)

      return success(undefined)
    })
  }

  /**
   * Verifies the code outside of any transaction, so no row lock or DB connection is held while hashing
   */
  private async findAndVerifyToken(
    email: EmailAddress,
    tokenValue: VerificationTokenValue,
    now: Date,
  ): Promise<Result<VerificationToken, RegisterIdentityApplicationError>> {
    const verificationToken = await this.verificationTokenRepository.findByEmail(email.value)

    if (!verificationToken) {
      return fail(RegisterIdentityApplicationError.tokenNotFound())
    }

    const createAccountVerificationTokenPurpose = VerificationTokenPurpose.createAccount()
    const validateTokenResult = verificationToken.validate(now, email, createAccountVerificationTokenPurpose)

    if (!validateTokenResult.success) {
      return this.handleDomainError(validateTokenResult.error, verificationToken, email)
    }

    const isCryptoValid = await this.verifyTokenService.verify(verificationToken, tokenValue.value)

    if (!isCryptoValid) {
      this.loggerService.warn('Token cryptography verification failed', {
        email: verificationToken.email.value,
        verificationTokenId: verificationToken.id.value,
        purpose: createAccountVerificationTokenPurpose.value,
      })

      return fail(RegisterIdentityApplicationError.invalidToken())
    }

    return success(verificationToken)
  }

  /**
   * Reads the token again under a row lock, so concurrent requests are serialized and the domain decides
   * whether it can still be used (it may have been used or replaced since it was verified)
   */
  private async lockAndRevalidateToken(
    verifiedToken: VerificationToken,
    email: EmailAddress,
    now: Date,
    context: TxContext,
  ): Promise<Result<VerificationToken, RegisterIdentityApplicationError>> {
    const lockedVerificationToken = await this.verificationTokenRepository.findByEmailWithLock(email.value, context)

    if (!lockedVerificationToken || !lockedVerificationToken.id.equals(verifiedToken.id)) {
      this.loggerService.warn('Signup rejected', {
        email: email.value,
        verificationTokenId: verifiedToken.id.value,
        reason: 'Verification token was replaced while the request was being processed',
      })

      return fail(RegisterIdentityApplicationError.invalidToken())
    }

    const validateTokenResult = lockedVerificationToken.validate(now, email, VerificationTokenPurpose.createAccount())

    if (!validateTokenResult.success) {
      return this.handleDomainError(validateTokenResult.error, lockedVerificationToken, email)
    }

    return success(lockedVerificationToken)
  }

  private validateInput(
    request: RegisterIdentityApplicationRequestDto,
  ): Result<ValidatedRegisterIdentityInput, RegisterIdentityApplicationError> {
    const inputErrors: RegisterIdentityError[] = []

    const emailResult = EmailAddress.safeCreate(request.email)

    if (!emailResult.success) {
      inputErrors.push(RegisterIdentityError.validationError('email', emailResult.error.message))
    }

    const tokenResult = VerificationTokenValue.safeCreate(request.token)
    if (!tokenResult.success) {
      inputErrors.push(RegisterIdentityError.validationError('token', tokenResult.error.message))
    }

    const passwordResult = UserPassword.safeCreate(request.password)
    if (!passwordResult.success) {
      inputErrors.push(RegisterIdentityError.validationError('password', passwordResult.error.message))
    }

    if (!emailResult.success || !tokenResult.success || !passwordResult.success) {
      return fail(RegisterIdentityApplicationError.invalidInput(inputErrors))
    }

    return success({
      email: emailResult.value,
      tokenValue: tokenResult.value,
      password: passwordResult.value,
    })
  }

  private handleDomainError(
    exception: VerificationTokenDomainException,
    verificationToken: VerificationToken,
    requestEmail: EmailAddress,
  ): Result<never, RegisterIdentityApplicationError> {
    const tokenState = {
      verificationTokenId: verificationToken.id.value,
      email: verificationToken.email.value,
      expiresAt: verificationToken.expiresAt,
      usedAt: verificationToken.usedAt,
      purpose: verificationToken.purpose.value,
      error: exception.message,
    }

    const exceptionId = exception.id
    const domainMessage = exception.message

    switch (exceptionId) {
      case VerificationTokenDomainException.verificationTokenAlreadyExpiredId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token has already expired',
        })
        return fail(RegisterIdentityApplicationError.tokenExpired(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenAlreadyUsedId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token was already used',
        })
        return fail(RegisterIdentityApplicationError.tokenAlreadyUsed(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenCannotBeUsedByUserId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token belongs to a different email address',
          requestEmail: requestEmail.value,
        })
        return fail(RegisterIdentityApplicationError.tokenInvalidOwner(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenCannotBeUsedForPurposeId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token was not generated for signup',
        })
        return fail(RegisterIdentityApplicationError.tokenPurposeMismatch(domainMessage))
      }

      default:
        throw exception
    }
  }
}
