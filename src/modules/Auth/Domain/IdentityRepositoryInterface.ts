import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'

export interface IdentityRepositoryInterface {
  /**
   * Finds an Identity by email (and acquires a pessimistic lock on the row)
   * @param email Identity email
   * @param context The transactional context
   * @returns The locked Identity if found, otherwise null
   */
  findByEmailWithLock(email: string, context: TxContext): Promise<Identity | null>

  /**
   * Finds an Identity by email
   * @param email Identity email
   * @param context The transactional context
   * @returns The Identity if found, otherwise null
   */
  findByEmail(email: string, context?: TxContext): Promise<Identity | null>

  /**
   * Finds an Identity by ID (and acquires a pessimistic lock on the row)
   * @param id Identity ID
   * @param context The transactional context
   * @returns The locked Identity if found, otherwise null
   */
  findByIdWithLock(id: Identifier, context: TxContext): Promise<Identity | null>

  /**
   * Finds an Identity by ID
   * @param id Identity ID
   * @param context The transactional context
   * @returns The Identity if found, otherwise null
   */
  findById(id: Identifier, context?: TxContext): Promise<Identity | null>

  /**
   * Checks if an Identity exists by email
   * @param email EmailAddress Value Object
   * @param context The transactional context
   * @returns True if the Identity exists, false otherwise
   */
  checkEmailExists(email: EmailAddress, context?: TxContext): Promise<boolean>

  /**
   * Persists a new Identity
   * @param identity Identity to insert
   * @param context The transactional context
   */
  save(identity: Identity, context?: TxContext): Promise<void>
}
