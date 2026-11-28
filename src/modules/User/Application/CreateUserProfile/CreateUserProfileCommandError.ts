enum CreateUserProfileInputErrorType {
  VALIDATION = 'validation',
  CONFLICT = 'conflict',
}

export class CreateUserProfileInputError {
  private constructor(
    public readonly field: string,
    public readonly error: string,
    public readonly type: CreateUserProfileInputErrorType,
  ) {}

  public static validationError(field: string, errorMessage: string): CreateUserProfileInputError {
    return new CreateUserProfileInputError(field, errorMessage, CreateUserProfileInputErrorType.VALIDATION)
  }

  public static conflictError(field: string, errorMessage: string): CreateUserProfileInputError {
    return new CreateUserProfileInputError(field, errorMessage, CreateUserProfileInputErrorType.CONFLICT)
  }
}

export class CreateUserProfileCommandError extends Error {
  public readonly __brand = 'CreateUserProfileCommandError' as const

  public readonly id: string
  public readonly name: string
  public readonly errors: Array<CreateUserProfileInputError> = []

  public static readonly invalidUserIdId = 'create_user_profile_command_invalid_user_id'
  public static readonly invalidInputId = 'create_user_profile_command_invalid_input'
  public static readonly duplicatedDataId = 'create_user_profile_command_duplicated_data'
  public static readonly userProfileAlreadyExistsId = 'create_user_profile_command_user_profile_already_exists'

  private constructor(message: string, id: string, errors?: Array<CreateUserProfileInputError>) {
    super(message)
    this.id = id
    this.name = CreateUserProfileCommandError.name

    if (errors) {
      this.errors = errors
    }
  }

  public static invalidUserId(domainMessage: string) {
    return new CreateUserProfileCommandError(domainMessage, this.invalidUserIdId)
  }

  public static invalidInput(errors: Array<CreateUserProfileInputError>) {
    return new CreateUserProfileCommandError('Input data is not valid to perform this operation', this.invalidInputId, errors)
  }

  public static duplicatedData(errors: Array<CreateUserProfileInputError>) {
    return new CreateUserProfileCommandError('Input data is not available to perform this operation', this.duplicatedDataId, errors)
  }

  public static userProfileAlreadyExists(domainMessage: string) {
    return new CreateUserProfileCommandError(domainMessage, this.userProfileAlreadyExistsId)
  }
}
