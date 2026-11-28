import { User } from '~/src/modules/User/Domain/User'
import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { UserEntity } from '~/src/modules/User/Infrastructure/Entities/user.entity'
import { UserModelTranslator } from '~/src/modules/User/Infrastructure/ModelTranslators/UserModelTranslator'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { UserRepositoryInterface } from '~/src/modules/User/Domain/UserRepositoryInterface'

export class PostgresqlUserRepository implements UserRepositoryInterface {
  private static readonly UNIQUE_VIOLATION_CODE = '23505'
  private static readonly USERNAME_UNIQUE_CONSTRAINT = 'unique_users_username'

  constructor(private readonly entityManagerResolver: TypeOrmManagerResolver) {}

  /**
   * Finds a user by ID
   * @param id User ID
   * @param context The transactional context
   * @returns The User entity if found, otherwise null
   */
  public async findById(id: Identifier, context?: TxContext): Promise<User | null> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const userRepository = entityManager.getRepository(UserEntity)

    const userEntity = await userRepository.findOneBy({ id: id.value })

    if (!userEntity) {
      return null
    }

    return UserModelTranslator.toDomain(userEntity)
  }

  /**
   * Persists a new user. Uniqueness is not checked beforehand (ask forgiveness, not permission)
   * @param user User to save
   * @param context the transactional context
   * @throws UserDomainException usernameAlreadyTaken when the username is already in use
   * @throws UserDomainException userAlreadyExists when a user with the same ID already exists
   */
  public async save(user: User, context?: TxContext): Promise<void> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const userRepository = entityManager.getRepository(UserEntity)

    const userRawModel = UserModelTranslator.toDatabase(user)

    try {
      await userRepository.insert(userRawModel)
    } catch (exception: unknown) {
      throw this.translateUniqueViolation(exception, user)
    }
  }

  // The error shape is checked instead of using instanceof QueryFailedError, which is not reliable across module instances
  private translateUniqueViolation(exception: unknown, user: User): unknown {
    const driverError = (exception as { driverError?: { code?: string; constraint?: string; detail?: string } } | null)?.driverError

    if (!driverError || driverError.code !== PostgresqlUserRepository.UNIQUE_VIOLATION_CODE) {
      return exception
    }

    if (driverError.constraint === PostgresqlUserRepository.USERNAME_UNIQUE_CONSTRAINT) {
      return UserDomainException.usernameAlreadyTaken(user.username.value)
    }

    if (driverError.detail?.startsWith('Key (id)')) {
      return UserDomainException.userAlreadyExists(user.id.value)
    }

    return exception
  }
}
