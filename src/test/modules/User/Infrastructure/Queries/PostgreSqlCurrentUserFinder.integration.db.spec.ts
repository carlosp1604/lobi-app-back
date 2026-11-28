import { QueryRunner } from 'typeorm'
import { withTransaction } from '~/src/test/utils/withTransaction'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { makeRawUser } from '~/src/test/modules/User/Infrastructure/UserRawTestMaker'
import { UserDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/UserDatabaseHelper'
import { PostgreSqlCurrentUserFinder } from '~/src/modules/User/Infrastructure/Queries/PostgreSqlCurrentUserFinder'

describe('PostgreSqlCurrentUserFinder', () => {
  let runner: QueryRunner
  let userDatabaseHelper: UserDatabaseHelper

  withTransaction((queryRunner) => {
    runner = queryRunner
  })

  beforeEach(() => {
    userDatabaseHelper = new UserDatabaseHelper(runner.manager)
  })

  it('should return the current user data', async () => {
    const rawUser = makeRawUser({ role: UserRole.owner().value })
    await userDatabaseHelper.save(rawUser)

    const result = await new PostgreSqlCurrentUserFinder(runner.manager).findById(Identifier.create(rawUser.id))

    expect(result).toEqual({
      id: rawUser.id,
      name: rawUser.name,
      username: rawUser.username,
      role: UserRole.owner().value,
      image_url: null,
    })
  })

  it('should return null when the identity has not completed the onboarding', async () => {
    const result = await new PostgreSqlCurrentUserFinder(runner.manager).findById(IdentifierMother.valid())

    expect(result).toBeNull()
  })

  it('should return null when the user has been deleted', async () => {
    const rawUser = makeRawUser({ deleted_at: new Date() })
    await userDatabaseHelper.save(rawUser)

    const result = await new PostgreSqlCurrentUserFinder(runner.manager).findById(Identifier.create(rawUser.id))

    expect(result).toBeNull()
  })
})
