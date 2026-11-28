import { QueryRunner } from 'typeorm'
import { withTransaction } from '~/src/test/utils/withTransaction'
import { IdentityStatus } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'
import { IdentityTestBuilder } from '~/src/test/modules/Auth/Domain/IdentityTestBuilder'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { EmailAddressMother } from '~/src/test/mothers/Domain/Shared/EmailAddressMother'
import { TypeOrmTxContext } from '~/src/modules/Shared/Infrastructure/TypeOrmUnitOfWork'
import { makeRawIdentity } from '~/src/test/modules/Auth/Infrastructure/IdentityRawTestMaker'
import { IdentityRawModel } from '~/src/modules/Auth/Infrastructure/Entities/identity.entity'
import { IdentityDatabaseHelper } from '~/src/test/modules/Auth/Infrastructure/IdentityDatabaseHelper'
import { TypeOrmManagerResolver } from '~/src/modules/Shared/Infrastructure/TypeOrmManagerResolver'
import { PostgreSqlIdentityRepository } from '~/src/modules/Auth/Infrastructure/PostgreSqlIdentityRepository'

describe('PostgreSqlIdentityRepository', () => {
  const now = new Date('2026-11-28T10:00:00.000Z')
  const identityId = IdentifierMother.valid()
  const email = EmailAddressMother.valid()

  let runner: QueryRunner
  let identityDatabaseHelper: IdentityDatabaseHelper
  let rawIdentity: IdentityRawModel

  withTransaction((queryRunner) => {
    runner = queryRunner
  })

  const buildRepositoryAndContext = () => {
    const repository = new PostgreSqlIdentityRepository({ resolve: () => runner.manager } as TypeOrmManagerResolver)
    const context = new TypeOrmTxContext(runner.manager)

    return { repository, context }
  }

  beforeEach(() => {
    identityDatabaseHelper = new IdentityDatabaseHelper(runner.manager)
    rawIdentity = makeRawIdentity({
      id: identityId.value,
      email: email.value,
      email_verified_at: now,
      created_at: now,
      updated_at: now,
    })
  })

  const checkIdentityFound = (identity: Awaited<ReturnType<PostgreSqlIdentityRepository['findById']>>) => {
    expect(identity).not.toBeNull()
    expect(identity!.id.equals(identityId)).toBe(true)
    expect(identity!.email.equals(email)).toBe(true)
    expect(identity!.status.equals(IdentityStatus.active())).toBe(true)
    expect(identity!.emailVerifiedAt).toEqual(now)
  }

  describe('finders', () => {
    it.each(['findById', 'findByIdWithLock'] as const)('%s should find the identity and translate it', async (method) => {
      await identityDatabaseHelper.save(rawIdentity)
      const { repository, context } = buildRepositoryAndContext()

      checkIdentityFound(await repository[method](identityId, context))
    })

    it.each(['findByEmail', 'findByEmailWithLock'] as const)('%s should find the identity and translate it', async (method) => {
      await identityDatabaseHelper.save(rawIdentity)
      const { repository, context } = buildRepositoryAndContext()

      checkIdentityFound(await repository[method](email.value, context))
    })

    it('should find the identity by email regardless of case', async () => {
      await identityDatabaseHelper.save(rawIdentity)
      const { repository, context } = buildRepositoryAndContext()

      checkIdentityFound(await repository.findByEmail(email.value.toUpperCase(), context))
    })

    it('should return null when the identity does not exist', async () => {
      const { repository, context } = buildRepositoryAndContext()

      expect(await repository.findById(identityId, context)).toBeNull()
      expect(await repository.findByEmail(email.value, context)).toBeNull()
    })
  })

  describe('checkEmailExists', () => {
    it('should return true when an identity with the email exists', async () => {
      await identityDatabaseHelper.save(rawIdentity)
      const { repository, context } = buildRepositoryAndContext()

      expect(await repository.checkEmailExists(email, context)).toBe(true)
    })

    it('should return false when no identity has the email', async () => {
      const { repository, context } = buildRepositoryAndContext()

      expect(await repository.checkEmailExists(email, context)).toBe(false)
    })
  })

  describe('save', () => {
    it('should insert the identity', async () => {
      const { repository, context } = buildRepositoryAndContext()
      const identity = new IdentityTestBuilder()
        .withId(identityId)
        .withEmail(email)
        .withEmailVerifiedAt(now)
        .withCreatedAt(now)
        .withUpdatedAt(now)
        .build()

      await repository.save(identity, context)

      expect(await identityDatabaseHelper.findById(identityId.value)).toEqual(rawIdentity)
    })
  })
})
