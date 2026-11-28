import { Identity } from '~/src/modules/Auth/Domain/Identity'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { EmailAddress } from '~/src/modules/Shared/Domain/ValueObject/EmailAddress'
import { IdentityEntity } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { IdentityRepositoryInterface } from '~/src/modules/Auth/Domain/IdentityRepositoryInterface'
import { IdentityModelTranslator } from '~/src/modules/Auth/Infrastructure/ModelTranslators/IdentityModelTranslator'

export class PostgreSqlIdentityRepository implements IdentityRepositoryInterface {
  constructor(private readonly entityManagerResolver: TypeOrmManagerResolver) {}

  /**
   * Finds an Identity by email (and acquires a pessimistic lock on the row)
   * @param email Identity email
   * @param context The transactional context
   * @returns The locked Identity if found, otherwise null
   */
  public async findByEmailWithLock(email: string, context: TxContext): Promise<Identity | null> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const identityEntity = await entityManager
      .createQueryBuilder(IdentityEntity, 'identity')
      .where('identity.email = :email', { email })
      .setLock('pessimistic_write')
      .getOne()

    if (!identityEntity) {
      return null
    }

    return IdentityModelTranslator.toDomain(identityEntity)
  }

  /**
   * Finds an Identity by email
   * @param email Identity email
   * @param context The transactional context
   * @returns The Identity if found, otherwise null
   */
  public async findByEmail(email: string, context?: TxContext): Promise<Identity | null> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const identityEntity = await entityManager.getRepository(IdentityEntity).findOneBy({ email })

    if (!identityEntity) {
      return null
    }

    return IdentityModelTranslator.toDomain(identityEntity)
  }

  /**
   * Finds an Identity by ID (and acquires a pessimistic lock on the row)
   * @param id Identity ID
   * @param context The transactional context
   * @returns The locked Identity if found, otherwise null
   */
  public async findByIdWithLock(id: Identifier, context: TxContext): Promise<Identity | null> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const identityEntity = await entityManager
      .createQueryBuilder(IdentityEntity, 'identity')
      .where('identity.id = :id', { id: id.value })
      .setLock('pessimistic_write')
      .getOne()

    if (!identityEntity) {
      return null
    }

    return IdentityModelTranslator.toDomain(identityEntity)
  }

  /**
   * Finds an Identity by ID
   * @param id Identity ID
   * @param context The transactional context
   * @returns The Identity if found, otherwise null
   */
  public async findById(id: Identifier, context?: TxContext): Promise<Identity | null> {
    const entityManager = this.entityManagerResolver.resolve(context)

    const identityEntity = await entityManager.getRepository(IdentityEntity).findOneBy({ id: id.value })

    if (!identityEntity) {
      return null
    }

    return IdentityModelTranslator.toDomain(identityEntity)
  }

  /**
   * Checks if an Identity exists by email
   * @param email EmailAddress Value Object
   * @param context The transactional context
   * @returns True if the Identity exists, false otherwise
   */
  public async checkEmailExists(email: EmailAddress, context?: TxContext): Promise<boolean> {
    const entityManager = this.entityManagerResolver.resolve(context)

    return entityManager.getRepository(IdentityEntity).existsBy({ email: email.value })
  }

  /**
   * Persists a new Identity
   * @param identity Identity to insert
   * @param context The transactional context
   */
  public async save(identity: Identity, context?: TxContext): Promise<void> {
    const entityManager = this.entityManagerResolver.resolve(context)

    await entityManager.getRepository(IdentityEntity).insert(IdentityModelTranslator.toDatabase(identity))
  }
}
