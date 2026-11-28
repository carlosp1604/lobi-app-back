/* eslint @typescript-eslint/unbound-method: 0 */
import { mock, mockReset } from 'jest-mock-extended'
import { EntityManager, QueryFailedError, Repository } from 'typeorm'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { UserTestBuilder } from '~/src/test/modules/User/Domain/UserTestBuilder'
import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { makeRawUser } from '~/src/test/modules/User/Infrastructure/UserRawTestMaker'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { PostgresqlUserRepository } from '~/src/modules/User/Infrastructure/PostgreSqlUserRepository'
import { UserModelTranslator } from '~/src/modules/User/Infrastructure/ModelTranslators/UserModelTranslator'
import { UserEntity, UserRawModelWithRelations } from '~/src/modules/User/Infrastructure/Entities/user.entity'

describe('PostgresqlUserRepository', () => {
  const mockedResolver = mock<TypeOrmManagerResolver>()
  const mockedUserRepository = mock<Repository<UserRawModelWithRelations>>()
  const mockedEntityManager = mock<EntityManager>({})
  const context: TxContext = { __opaque_tx_context: true }

  beforeEach(() => {
    jest.restoreAllMocks()

    mockReset(mockedResolver)
    mockReset(mockedUserRepository)
    mockReset(mockedEntityManager)

    mockedResolver.resolve.mockReturnValue(mockedEntityManager)
    mockedEntityManager.getRepository.mockReturnValue(mockedUserRepository)
  })

  const buildUniqueViolation = (driverError: Record<string, unknown>) => {
    return new QueryFailedError('INSERT INTO users', [], Object.assign(new Error('duplicate key'), driverError))
  }

  describe('findById', () => {
    it('should translate the found entity to domain', async () => {
      const userId = IdentifierMother.valid()
      const rawUser = makeRawUser({ id: userId.value })
      mockedUserRepository.findOneBy.mockResolvedValue(rawUser)

      const repository = new PostgresqlUserRepository(mockedResolver)
      const result = await repository.findById(userId, context)

      expect(mockedResolver.resolve).toHaveBeenCalledWith(context)
      expect(mockedEntityManager.getRepository).toHaveBeenCalledWith(UserEntity)
      expect(mockedUserRepository.findOneBy).toHaveBeenCalledWith({ id: userId.value })
      expect(result).toEqual(UserModelTranslator.toDomain(rawUser))
    })

    it('should return null when the user does not exist', async () => {
      mockedUserRepository.findOneBy.mockResolvedValue(null)

      const repository = new PostgresqlUserRepository(mockedResolver)

      await expect(repository.findById(IdentifierMother.valid(), context)).resolves.toBeNull()
    })
  })

  describe('save', () => {
    const user = new UserTestBuilder().build()

    it('should insert the translated raw model', async () => {
      const repository = new PostgresqlUserRepository(mockedResolver)

      await repository.save(user, context)

      expect(mockedUserRepository.insert).toHaveBeenCalledWith(UserModelTranslator.toDatabase(user))
    })

    it('should translate a username unique violation into usernameAlreadyTaken', async () => {
      mockedUserRepository.insert.mockRejectedValue(buildUniqueViolation({ code: '23505', constraint: 'unique_users_username' }))

      const repository = new PostgresqlUserRepository(mockedResolver)

      await expect(repository.save(user, context)).rejects.toStrictEqual(UserDomainException.usernameAlreadyTaken(user.username.value))
    })

    it('should translate a primary key unique violation into userAlreadyExists', async () => {
      mockedUserRepository.insert.mockRejectedValue(
        buildUniqueViolation({ code: '23505', constraint: 'PK_users', detail: `Key (id)=(${user.id.value}) already exists.` }),
      )

      const repository = new PostgresqlUserRepository(mockedResolver)

      await expect(repository.save(user, context)).rejects.toStrictEqual(UserDomainException.userAlreadyExists(user.id.value))
    })

    it('should rethrow any other database error untouched', async () => {
      const otherError = buildUniqueViolation({ code: '23503', constraint: 'some_foreign_key' })
      mockedUserRepository.insert.mockRejectedValue(otherError)

      const repository = new PostgresqlUserRepository(mockedResolver)

      await expect(repository.save(user, context)).rejects.toBe(otherError)
    })
  })
})
