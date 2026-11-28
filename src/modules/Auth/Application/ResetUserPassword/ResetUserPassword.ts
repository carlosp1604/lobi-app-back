import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { Result, success, fail } from '~/src/modules/Shared/Domain/Result'
import { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { HasherServiceInterface } from '~/src/modules/Auth/Domain/HasherServiceInterface'
import { VerificationTokenRepositoryInterface } from '~/src/modules/Auth/Domain/VerificationTokenRepositoryInterface'
import { IdentityRepositoryInterface } from '~/src/modules/Auth/Domain/IdentityRepositoryInterface'
import { UserCredentialRepositoryInterface } from '~/src/modules/Auth/Domain/UserCredentialRepositoryInterface'
import { UserSessionRepositoryInterface } from '~/src/modules/Auth/Domain/UserSessionRepositoryInterface'
import { DomainEventRepositoryInterface } from '~/src/modules/Shared/Domain/DomainEventRepositoryInterface'
import { VerifyTokenService } from '~/src/modules/Auth/Domain/VerifyTokenService'
import { UserPassword } from '~/src/modules/Auth/Domain/ValueObject/UserPassword'
import { VerificationTokenValue } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenValue'
import { VerificationTokenPurpose } from '~/src/modules/Auth/Domain/ValueObject/VerificationTokenPurpose'
import { VerificationTokenDomainException } from '~/src/modules/Auth/Domain/VerificationTokenDomainException'
import { VerificationToken } from '~/src/modules/Auth/Domain/VerificationToken'
import { ResetUserPasswordApplicationRequestDto } from '~/src/modules/Auth/Application/ResetUserPassword/ResetUserPasswordApplicationRequestDto'
import {
  ResetUserPasswordApplicationError,
  ResetUserPasswordError,
} from '~/src/modules/Auth/Application/ResetUserPassword/ResetUserPasswordApplicationError'
import { AuthDomainEventFactory } from '~/src/modules/Auth/Domain/AuthDomainEventFactory'
import { PasswordHash } from '~/src/modules/Auth/Domain/ValueObject/PasswordHash'
import { Identity } from '~/src/modules/Auth/Domain/Identity'

type ValidatedResetPasswordInput = {
  email: EmailAddress
  password: UserPassword
  tokenValue: VerificationTokenValue
}

export class ResetUserPassword {
  constructor(
    private readonly identityRepository: IdentityRepositoryInterface,
    private readonly userCredentialRepository: UserCredentialRepositoryInterface,
    private readonly sessionRepository: UserSessionRepositoryInterface,
    private readonly verificationTokenRepository: VerificationTokenRepositoryInterface,
    private readonly domainEventRepository: DomainEventRepositoryInterface,
    private readonly verifyTokenService: VerifyTokenService,
    private readonly hasherService: HasherServiceInterface,
    private readonly clockService: ClockServiceInterface,
    private readonly unitOfWork: UnitOfWork,
    private readonly loggerService: LoggerServiceInterface,
    private readonly authDomainEventFactory: AuthDomainEventFactory,
  ) {}

  public async execute(request: ResetUserPasswordApplicationRequestDto): Promise<Result<void, ResetUserPasswordApplicationError>> {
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

    const findUserResult = await this.findAndValidateUser(email)

    if (!findUserResult.success) {
      return findUserResult
    }

    const user = findUserResult.value

    const currentCredential = await this.userCredentialRepository.findByUserId(user.id.value)

    if (!currentCredential) {
      this.logMissingCredential(user)

      return fail(ResetUserPasswordApplicationError.userDoesNotHaveCredentials())
    }

    // Password hashing is expensive, so it only runs once the verification code has been proven valid
    // and always outside of the transaction, so no row lock or DB connection is held while hashing
    const passwordMatchCurrentOne = await this.hasherService.compare(password.value, currentCredential.passwordHash.value)

    if (passwordMatchCurrentOne) {
      this.loggerService.warn('Password reset rejected', {
        userId: user.id.value,
        reason: 'The new password is the same as the current one',
      })

      return fail(ResetUserPasswordApplicationError.samePasswordValue())
    }

    const newPasswordHashString = await this.hasherService.hash(password.value)
    const newPasswordHash = PasswordHash.fromString(newPasswordHashString)

    return this.unitOfWork.runInTransaction(async (context) => {
      // The user row is locked to serialize with login/refresh, so no new session can be created while the existing ones are revoked
      const lockedUser = await this.identityRepository.findByEmailWithLock(email.value, context)

      if (!lockedUser || !lockedUser.isActive()) {
        this.loggerService.warn('Password reset rejected', {
          email: email.value,
          reason: 'User was deleted or disabled while the password was being reset',
        })

        return fail(lockedUser ? ResetUserPasswordApplicationError.userDisabled() : ResetUserPasswordApplicationError.userNotFound())
      }

      // Read again under the user lock to avoid overwriting concurrent changes (failed attempts, last login...)
      const userCredential = await this.userCredentialRepository.findByUserId(lockedUser.id.value, context)

      if (!userCredential) {
        this.logMissingCredential(lockedUser)

        return fail(ResetUserPasswordApplicationError.userDoesNotHaveCredentials())
      }

      const lockTokenResult = await this.lockAndRevalidateToken(verificationToken, email, now, context)

      if (!lockTokenResult.success) {
        return lockTokenResult
      }

      const lockedVerificationToken = lockTokenResult.value

      lockedVerificationToken.markAsUsed(now, email, VerificationTokenPurpose.resetPassword())

      userCredential.updatePasswordHash(newPasswordHash, now)

      const domainEvent = this.authDomainEventFactory.createPasswordResetEvent(
        lockedUser.id,
        lockedUser.email,
        deviceLocation,
        deviceInfo,
        userIpHash,
        now,
      )

      const activeSessions = await this.sessionRepository.findUserActiveSessions(lockedUser.id, now, context)

      for (const session of activeSessions) {
        session.revoke(now)
      }

      await this.userCredentialRepository.update(userCredential, context)
      await this.verificationTokenRepository.update(lockedVerificationToken, context)

      if (activeSessions.length > 0) {
        await this.sessionRepository.save(activeSessions, context)
      }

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
  ): Promise<Result<VerificationToken, ResetUserPasswordApplicationError>> {
    const verificationToken = await this.verificationTokenRepository.findByEmail(email.value)

    if (!verificationToken) {
      return fail(ResetUserPasswordApplicationError.tokenNotFound())
    }

    const validateTokenResult = verificationToken.validate(now, email, VerificationTokenPurpose.resetPassword())

    if (!validateTokenResult.success) {
      return this.handleDomainError(validateTokenResult.error, verificationToken, email)
    }

    const isCryptoValid = await this.verifyTokenService.verify(verificationToken, tokenValue.value)

    if (!isCryptoValid) {
      this.loggerService.warn('Token cryptography verification failed', {
        email: verificationToken.email.value,
        verificationTokenId: verificationToken.id.value,
        purpose: VerificationTokenPurpose.resetPassword().value,
      })

      return fail(ResetUserPasswordApplicationError.invalidToken())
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
  ): Promise<Result<VerificationToken, ResetUserPasswordApplicationError>> {
    const lockedVerificationToken = await this.verificationTokenRepository.findByEmailWithLock(email.value, context)

    if (!lockedVerificationToken || !lockedVerificationToken.id.equals(verifiedToken.id)) {
      this.loggerService.warn('Password reset rejected', {
        email: email.value,
        verificationTokenId: verifiedToken.id.value,
        reason: 'Verification token was replaced while the request was being processed',
      })

      return fail(ResetUserPasswordApplicationError.invalidToken())
    }

    const validateTokenResult = lockedVerificationToken.validate(now, email, VerificationTokenPurpose.resetPassword())

    if (!validateTokenResult.success) {
      return this.handleDomainError(validateTokenResult.error, lockedVerificationToken, email)
    }

    return success(lockedVerificationToken)
  }

  private async findAndValidateUser(email: EmailAddress): Promise<Result<Identity, ResetUserPasswordApplicationError>> {
    const user = await this.identityRepository.findByEmail(email.value)

    if (!user) {
      this.loggerService.warn('Data anomaly detected', {
        email: email.value,
        reason: 'Attempted to consume an orphaned reset-password token for a deleted user',
      })

      return fail(ResetUserPasswordApplicationError.userNotFound())
    }

    if (!user.isActive()) {
      this.loggerService.warn('Password reset rejected', {
        email: email.value,
        reason: 'User is disabled',
      })

      return fail(ResetUserPasswordApplicationError.userDisabled())
    }

    return success(user)
  }

  private logMissingCredential(user: Identity): void {
    this.loggerService.error('Inconsistent state', undefined, {
      userId: user.id.value,
      reason: 'Active user has no credentials',
    })
  }

  private validateInput(
    request: ResetUserPasswordApplicationRequestDto,
  ): Result<ValidatedResetPasswordInput, ResetUserPasswordApplicationError> {
    const inputErrors: ResetUserPasswordError[] = []

    const emailResult = EmailAddress.safeCreate(request.email)

    if (!emailResult.success) {
      inputErrors.push(ResetUserPasswordError.validationError('email', emailResult.error.message))
    }

    const tokenResult = VerificationTokenValue.safeCreate(request.token)
    if (!tokenResult.success) {
      inputErrors.push(ResetUserPasswordError.validationError('token', tokenResult.error.message))
    }

    const passwordResult = UserPassword.safeCreate(request.password)
    if (!passwordResult.success) {
      inputErrors.push(ResetUserPasswordError.validationError('password', passwordResult.error.message))
    }

    if (!emailResult.success || !tokenResult.success || !passwordResult.success) {
      return fail(ResetUserPasswordApplicationError.invalidInput(inputErrors))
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
  ): Result<never, ResetUserPasswordApplicationError> {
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
        return fail(ResetUserPasswordApplicationError.tokenExpired(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenAlreadyUsedId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token was already used',
        })
        return fail(ResetUserPasswordApplicationError.tokenAlreadyUsed(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenCannotBeUsedByUserId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token belongs to a different email address',
          requestEmail: requestEmail.value,
        })
        return fail(ResetUserPasswordApplicationError.tokenInvalidOwner(domainMessage))
      }

      case VerificationTokenDomainException.verificationTokenCannotBeUsedForPurposeId: {
        this.loggerService.warn('Verification token validation failed', {
          ...tokenState,
          reason: 'Token was not generated for password reset',
        })
        return fail(ResetUserPasswordApplicationError.tokenPurposeMismatch(domainMessage))
      }

      default: {
        throw exception
      }
    }
  }
}
