import { User } from '~/src/modules/User/Domain/User'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { UserName } from '~/src/modules/User/Domain/ValueObject/UserName'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { OwnerProfile } from '~/src/modules/User/Domain/Profile/OwnerProfile'
import { UserUsername } from '~/src/modules/User/Domain/ValueObject/UserUsername'
import { SportsmanProfile } from '~/src/modules/User/Domain/Profile/SportsmanProfile'
import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { Result, success, fail } from '~/src/modules/Shared/Domain/Result'
import { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import { UserRepositoryInterface } from '~/src/modules/User/Domain/UserRepositoryInterface'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { ProfileRepositoryInterface } from '~/src/modules/User/Domain/Profile/ProfileRepositoryInterface'
import { CreateUserProfileCommand } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommand'
import {
  CreateUserProfileCommandError,
  CreateUserProfileInputError,
} from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandError'

type ValidatedCreateUserProfileInput = {
  userId: Identifier
  username: UserUsername
  name: UserName
  role: UserRole
}

/**
 * Onboarding: creates the User (and its profiles) for an Identity that has already been registered in the Auth context.
 * The User shares its ID with the Identity, which is taken from the access token
 */
export class CreateUserProfileCommandHandler {
  constructor(
    private readonly userRepository: UserRepositoryInterface,
    private readonly profileRepository: ProfileRepositoryInterface,
    private readonly clockService: ClockServiceInterface,
    private readonly unitOfWork: UnitOfWork,
    private readonly loggerService: LoggerServiceInterface,
    private readonly idGeneratorService: IdGeneratorServiceInterface,
  ) {}

  public async execute(command: CreateUserProfileCommand): Promise<Result<void, CreateUserProfileCommandError>> {
    const now = this.clockService.now()

    const validateCommandResult = this.validateCommand(command)

    if (!validateCommandResult.success) {
      return validateCommandResult
    }

    const { userId, username, name, role } = validateCommandResult.value

    try {
      await this.unitOfWork.runInTransaction(async (context) => {
        const user = User.create(userId, username, name, role, now)

        const sportsmanProfileId = Identifier.create(this.idGeneratorService.generateId())
        const sportsmanProfile = SportsmanProfile.create(sportsmanProfileId, userId, now)

        // Uniqueness is not checked beforehand: the repository reports the conflict if it happens
        await this.userRepository.save(user, context)
        await this.profileRepository.saveSportsmanProfile(sportsmanProfile, context)

        if (role.equals(UserRole.owner())) {
          const ownerProfileId = Identifier.create(this.idGeneratorService.generateId())
          const ownerProfile = OwnerProfile.create(ownerProfileId, userId, now)

          await this.profileRepository.saveOwnerProfile(ownerProfile, context)
        }
      })
    } catch (exception: unknown) {
      return this.handleSaveException(exception, userId, username)
    }

    return success(undefined)
  }

  private handleSaveException(
    exception: unknown,
    userId: Identifier,
    username: UserUsername,
  ): Result<never, CreateUserProfileCommandError> {
    if (!(exception instanceof UserDomainException)) {
      throw exception
    }

    switch (exception.id) {
      case UserDomainException.usernameAlreadyTakenId:
        this.loggerService.warn('User profile creation rejected', {
          userId: userId.value,
          username: username.value,
          reason: 'Username is already taken',
        })

        return fail(
          CreateUserProfileCommandError.duplicatedData([CreateUserProfileInputError.conflictError('username', exception.message)]),
        )

      case UserDomainException.userAlreadyExistsId:
        this.loggerService.warn('User profile creation rejected', {
          userId: userId.value,
          reason: 'User profile already exists',
        })

        return fail(CreateUserProfileCommandError.userProfileAlreadyExists(exception.message))

      default:
        throw exception
    }
  }

  private validateCommand(command: CreateUserProfileCommand): Result<ValidatedCreateUserProfileInput, CreateUserProfileCommandError> {
    const userIdResult = Identifier.safeCreate(command.userId)

    if (!userIdResult.success) {
      return fail(CreateUserProfileCommandError.invalidUserId(userIdResult.error.message))
    }

    const errors: Array<CreateUserProfileInputError> = []

    const usernameResult = UserUsername.safeCreate(command.username)
    if (!usernameResult.success) {
      errors.push(CreateUserProfileInputError.validationError('username', usernameResult.error.message))
    }

    const nameResult = UserName.safeCreate(command.name)
    if (!nameResult.success) {
      errors.push(CreateUserProfileInputError.validationError('name', nameResult.error.message))
    }

    const roleResult = UserRole.safeCreateSelfAssignable(command.requestedRole)
    if (!roleResult.success) {
      errors.push(CreateUserProfileInputError.validationError('requestedRole', roleResult.error.message))
    }

    if (!usernameResult.success || !nameResult.success || !roleResult.success) {
      return fail(CreateUserProfileCommandError.invalidInput(errors))
    }

    return success({
      userId: userIdResult.value,
      username: usernameResult.value,
      name: nameResult.value,
      role: roleResult.value,
    })
  }
}
