import { User } from '~/src/modules/User/Domain/User'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'

export interface UserRepositoryInterface {
  /**
   * Finds a user by ID
   * @param id User ID
   * @param context The transactional context
   * @returns The User entity if found, otherwise null
   */
  findById(id: Identifier, context?: TxContext): Promise<User | null>

  /**
   * Persists a new user. Uniqueness is not checked beforehand (ask forgiveness, not permission)
   * @param user User to save
   * @param context the transactional context
   * @throws UserDomainException usernameAlreadyTaken when the username is already in use
   * @throws UserDomainException userAlreadyExists when a user with the same ID already exists
   */
  save(user: User, context?: TxContext): Promise<void>
}
