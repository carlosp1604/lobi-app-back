import { DataSource } from 'typeorm'
import { ClockServiceMock } from '~/src/test/utils/ClockServiceMock'
import { LoggerServiceMock } from '~/src/test/utils/LoggerServiceMock'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserRoleMother } from '~/src/test/mothers/UserRoleMother'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { TypeOrmUnitOfWork } from '~/src/modules/Shared/Infrastructure/TypeOrmUnitOfWork'
import { UserDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/UserDatabaseHelper'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { PostgresqlUserRepository } from '~/src/modules/User/Infrastructure/PostgreSqlUserRepository'
import { NodeIdGeneratorService } from '~/src/modules/Shared/Infrastructure/Services/NodeIdGeneratorService'
import { PostgreSqlProfileRepository } from '~/src/modules/User/Infrastructure/Profile/PostgreSqlProfileRepository'
import { OwnerProfileDatabaseHelper } from '~/src/test/modules/User/Infrastructure/Profile/OwnerProfileDatabaseHelper'
import { CreateUserProfileCommand } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommand'
import { SportsmanProfileDatabaseHelper } from '~/src/test/modules/User/Infrastructure/Profile/SportsmanProfileDatabaseHelper'
import { CreateUserProfileCommandError } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandError'
import { CreateUserProfileCommandHandler } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandHandler'

/**
 * Uses real transactions (not the per-test rollback helper): a unique violation aborts the transaction,
 * and the handler relies on the database to report it (ask forgiveness, not permission)
 */
describe('CreateUserProfileCommandHandler', () => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const dataSource: DataSource = global.dataSource
  const now = new Date('2026-11-28T10:00:00.000Z')

  const userDatabaseHelper = new UserDatabaseHelper(dataSource.manager)
  const sportsmanProfileDatabaseHelper = new SportsmanProfileDatabaseHelper(dataSource.manager)
  const ownerProfileDatabaseHelper = new OwnerProfileDatabaseHelper(dataSource.manager)

  const cleanDatabase = async () => {
    await dataSource.query('DELETE FROM owner_profiles')
    await dataSource.query('DELETE FROM sportsman_profiles')
    await dataSource.query('DELETE FROM users')
  }

  beforeEach(cleanDatabase)
  afterAll(cleanDatabase)

  const buildHandler = () => {
    const resolver = new TypeOrmManagerResolver(dataSource)

    return new CreateUserProfileCommandHandler(
      new PostgresqlUserRepository(resolver),
      new PostgreSqlProfileRepository(resolver),
      new ClockServiceMock(now),
      new TypeOrmUnitOfWork(dataSource),
      new LoggerServiceMock(),
      new NodeIdGeneratorService(),
    )
  }

  const buildCommand = (overrides: Partial<CreateUserProfileCommand> = {}) =>
    new CreateUserProfileCommand(
      overrides.userId ?? IdentifierMother.valid().value,
      overrides.username ?? UserUsernameMother.random().value,
      overrides.name ?? UserNameMother.valid().value,
      overrides.requestedRole ?? UserRoleMother.sportsman().value,
    )

  it('should create the user and its sportsman profile', async () => {
    const command = buildCommand()

    const result = await buildHandler().execute(command)

    expect(result.success).toBe(true)
    expect(await userDatabaseHelper.count()).toBe(1)
    expect(await sportsmanProfileDatabaseHelper.findByUserId(command.userId)).not.toBeNull()
    expect(await ownerProfileDatabaseHelper.count()).toBe(0)
  })

  it('should also create the owner profile when the requested role is owner', async () => {
    const command = buildCommand({ requestedRole: UserRoleMother.owner().value })

    const result = await buildHandler().execute(command)

    expect(result.success).toBe(true)
    expect(await ownerProfileDatabaseHelper.findByUserId(command.userId)).not.toBeNull()
  })

  it('should return duplicatedData and persist nothing when the username is already taken', async () => {
    const takenUsername = UserUsernameMother.random().value
    await buildHandler().execute(buildCommand({ username: takenUsername }))

    const result = await buildHandler().execute(buildCommand({ username: takenUsername }))

    expect(result.success).toBe(false)
    expect(result['error'].id).toBe(CreateUserProfileCommandError.duplicatedDataId)
    expect(await userDatabaseHelper.count()).toBe(1)
    expect(await sportsmanProfileDatabaseHelper.count()).toBe(1)
  })

  it('should return userProfileAlreadyExists when the identity already completed the onboarding', async () => {
    const userId = IdentifierMother.valid().value
    await buildHandler().execute(buildCommand({ userId }))

    const result = await buildHandler().execute(buildCommand({ userId }))

    expect(result.success).toBe(false)
    expect(result['error'].id).toBe(CreateUserProfileCommandError.userProfileAlreadyExistsId)
    expect(await userDatabaseHelper.count()).toBe(1)
  })

  it('should let only one of two concurrent requests take the same username', async () => {
    const contestedUsername = UserUsernameMother.random().value

    const results = await Promise.all([
      buildHandler().execute(buildCommand({ username: contestedUsername })),
      buildHandler().execute(buildCommand({ username: contestedUsername })),
    ])

    const successes = results.filter((result) => result.success)
    const failures = results.filter((result) => !result.success)

    expect(successes).toHaveLength(1)
    expect(failures).toHaveLength(1)
    expect(failures[0]['error'].id).toBe(CreateUserProfileCommandError.duplicatedDataId)
    expect(await userDatabaseHelper.count()).toBe(1)
  })
})
