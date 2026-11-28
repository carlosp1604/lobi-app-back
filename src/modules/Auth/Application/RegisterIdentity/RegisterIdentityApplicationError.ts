enum RegisterIdentityErrorType {
  VALIDATION = 'validation',
  CONFLICT = 'conflict',
}

export class RegisterIdentityError {
  private constructor(
    public readonly field: string,
    public readonly error: string | Array<string>,
    public readonly type: RegisterIdentityErrorType,
  ) {}

  public static validationError(field: string, errorMessage: string) {
    return new RegisterIdentityError(field, errorMessage, RegisterIdentityErrorType.VALIDATION)
  }

  public static conflictError(field: string) {
    return new RegisterIdentityError(field, 'Value is already in use', RegisterIdentityErrorType.CONFLICT)
  }
}

export class RegisterIdentityApplicationError extends Error {
  public readonly __brand = 'RegisterIdentityError' as const

  public readonly id: string
  public readonly name: string
  public readonly errors: Array<RegisterIdentityError> = []

  public static invalidInputId = 'register_identity_invalid_input'
  public static duplicatedDataId = 'register_identity_duplicated_data'
  public static tokenNotFoundId = 'register_identity_error_token_not_found'
  public static invalidVerificationTokenId = 'register_identity_error_invalid_verification_token'
  public static tokenExpiredId = 'register_identity_error_token_expired'
  public static tokenAlreadyUsedId = 'register_identity_error_token_already_used'
  public static tokenInvalidOwnerId = 'register_identity_error_token_invalid_owner'
  public static tokenPurposeMismatchId = 'register_identity_error_token_purpose_mismatch'

  private constructor(message: string, id: string, errors?: Array<RegisterIdentityError>) {
    super(message)
    this.id = id
    this.name = RegisterIdentityApplicationError.name

    if (errors) {
      this.errors = errors
    }
  }

  public static invalidInput(errors: Array<RegisterIdentityError>) {
    return new RegisterIdentityApplicationError('Input data is not valid to perform this operation', this.invalidInputId, errors)
  }

  public static duplicatedData(errors: Array<RegisterIdentityError>) {
    return new RegisterIdentityApplicationError('Input data is not available to perform this operation', this.duplicatedDataId, errors)
  }

  public static tokenNotFound() {
    return new RegisterIdentityApplicationError(
      'No valid verification token was found for the provided email address',
      this.tokenNotFoundId,
    )
  }

  public static invalidToken() {
    return new RegisterIdentityApplicationError('The provided verification code is incorrect', this.invalidVerificationTokenId)
  }

  public static tokenExpired(domainMessage: string) {
    return new RegisterIdentityApplicationError(domainMessage, this.tokenExpiredId)
  }

  public static tokenAlreadyUsed(domainMessage: string) {
    return new RegisterIdentityApplicationError(domainMessage, this.tokenAlreadyUsedId)
  }

  public static tokenInvalidOwner(domainMessage: string) {
    return new RegisterIdentityApplicationError(domainMessage, this.tokenInvalidOwnerId)
  }

  public static tokenPurposeMismatch(domainMessage: string) {
    return new RegisterIdentityApplicationError(domainMessage, this.tokenPurposeMismatchId)
  }
}
