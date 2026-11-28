import { QueryRunner } from 'typeorm'
import { User } from '~/src/modules/User/Domain/User'
import { withTransaction } from '~/src/test/utils/withTransaction'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { UserTestBuilder } from '~/src/test/modules/User/Domain/UserTestBuilder'
import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { TypeOrmTxContext } from '~/src/modules/Shared/Infrastructure/TypeOrmUnitOfWork'
import { makeRawUser } from '~/src/test/modules/User/Infrastructure/UserRawTestMaker'
import { UserDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/UserDatabaseHelper'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { PostgresqlUserRepository } from '~/src/modules/User/Infrastructure/PostgreSqlUserRepository'
import { UserEntity, UserRawModelWithRelations } from '~/src/modules/User/Infrastructure/Entities/user.entity'

describe('PostgresqlUserRepository', () => {
  const userId = IdentifierMother.valid()
  const userName = UserNameMother.valid()
  const username = UserUsernameMother.random()
  const now = new Date('2025-09-26T14:11:25Z')

  let runner: QueryRunner
  let userDatabaseHelper: UserDatabaseHelper
  let baseRawUser: UserRawModelWithRelations

  withTransaction((queryRunner) => {
    runner = queryRunner
  })

  const buildRepositoryAndContext = () => {
    const repository = new PostgresqlUserRepository({ resolve: () => runner.manager } as TypeOrmManagerResolver)
    const context = new TypeOrmTxContext(runner.manager)

    return { repository, context }
  }

  beforeEach(() => {
    userDatabaseHelper = new UserDatabaseHelper(runner.manager)

    baseRawUser = makeRawUser({
      id: userId.value,
      username: username.value,
      role: UserRole.sportsman().value,
      name: userName.value,
      user_upload_id: null,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    })
  })

  const checkUserFound = (result: User | null) => {
    expect(result).not.toBeNull()
    expect(result?.id.equals(userId)).toBe(true)
    expect(result?.role.equals(UserRole.sportsman())).toBe(true)
    expect(result?.username.equals(username)).toBe(true)
    expect(result?.name.equals(userName)).toBe(true)
    expect(result?.userUploadId).toBeNull()
    expect(result?.deletedAt).toBeNull()
    expect(result?.createdAt).toEqual(now)
    expect(result?.updatedAt).toEqual(now)
  }

  describe('findById', () => {
    it('should find user and translate to domain correctly', async () => {
      await userDatabaseHelper.save(baseRawUser)

      const { repository, context } = buildRepositoryAndContext()

      const result = await repository.findById(userId, context)

      checkUserFound(result)
    })

    it('should return null when user does not exist', async () => {
      const { repository, context } = buildRepositoryAndContext()

      const result = await repository.findById(userId, context)

      expect(result).toBeNull()
    })

    it('should return null when user has been deleted', async () => {
      await userDatabaseHelper.save({ ...baseRawUser, deleted_at: now })

      const { repository, context } = buildRepositoryAndContext()

      const result = await repository.findById(userId, context)

      expect(result).toBeNull()
    })
  })

  describe('save', () => {
    const buildUser = () =>
      new UserTestBuilder().withId(userId).withUsername(username).withName(userName).withCreatedAt(now).withUpdatedAt(now).build()

    it('should save user correctly', async () => {
      const { repository, context } = buildRepositoryAndContext()

      const user = buildUser()

      await repository.save(user, context)

      const foundUser = await runner.manager.getRepository(UserEntity).findOneBy({ id: userId.value })

      expect(foundUser?.id).toBe(user.id.value)
      expect(foundUser?.username).toBe(user.username.value)
      expect(foundUser?.name).toBe(user.name.value)
      expect(foundUser?.role).toBe(user.role.value)
      expect(foundUser?.user_upload_id).toBeNull()
      expect(foundUser?.created_at).toEqual(user.createdAt)
      expect(foundUser?.updated_at).toEqual(user.updatedAt)
    })

    it('should throw usernameAlreadyTaken when the username is already in use', async () => {
      await userDatabaseHelper.save({ ...baseRawUser, id: IdentifierMother.valid().value })

      const { repository, context } = buildRepositoryAndContext()

      await expect(repository.save(buildUser(), context)).rejects.toStrictEqual(
        UserDomainException.usernameAlreadyTaken(username.value),
      )
    })

    it('should throw userAlreadyExists when a user with the same ID already exists', async () => {
      await userDatabaseHelper.save({ ...baseRawUser, username: UserUsernameMother.random().value })

      const { repository, context } = buildRepositoryAndContext()

      await expect(repository.save(buildUser(), context)).rejects.toStrictEqual(UserDomainException.userAlreadyExists(userId.value))
    })
  })
})
