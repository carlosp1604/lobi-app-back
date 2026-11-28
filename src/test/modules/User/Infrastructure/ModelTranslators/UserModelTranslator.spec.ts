import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { UserModelTranslator } from '~/src/modules/User/Infrastructure/ModelTranslators/UserModelTranslator'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserTestBuilder } from '~/src/test/modules/User/Domain/UserTestBuilder'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { makeRawUser } from '~/src/test/modules/User/Infrastructure/UserRawTestMaker'
import { UserRawModelWithRelations } from '~/src/modules/User/Infrastructure/Entities/user.entity'
import { User } from '~/src/modules/User/Domain/User'
import { UserUsername } from '~/src/modules/User/Domain/ValueObject/UserUsername'
import { UserName } from '~/src/modules/User/Domain/ValueObject/UserName'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'

describe('UserModelTranslator', () => {
  const isoDate = '2025-09-16T09:14:34.000Z'
  const now = new Date(isoDate)

  const baseRaw = makeRawUser({
    created_at: now,
    updated_at: now,
    user_upload_id: IdentifierMother.valid().value,
    deleted_at: null,
  })

  describe('toDomain', () => {
    const checkResult = (result: User, raw: UserRawModelWithRelations) => {
      expect(result.id).toBeInstanceOf(Identifier)
      expect(result.username).toBeInstanceOf(UserUsername)
      expect(result.name).toBeInstanceOf(UserName)
      expect(result.role).toBeInstanceOf(UserRole)

      expect(result.id.value).toBe(raw.id)
      expect(result.username.value).toBe(raw.username)
      expect(result.name.value).toBe(raw.name)
      expect(result.role.value).toBe(raw.role)

      if (raw.user_upload_id === null) {
        expect(result.userUploadId).toBeNull()
      } else {
        expect(result.userUploadId).toBeInstanceOf(Identifier)
        expect(result.userUploadId?.value).toBe(raw.user_upload_id)
      }

      expect(result.createdAt).toEqual(raw.created_at)
      expect(result.updatedAt).toEqual(raw.updated_at)
      expect(result.deletedAt).toEqual(raw.deleted_at)
    }

    it('should return domain object when nullable fields are not NULL', () => {
      const raw = { ...baseRaw, deleted_at: now }

      const result = UserModelTranslator.toDomain(raw)

      checkResult(result, raw)
      expect(result.deletedAt).toEqual(now)
      expect(result.userUploadId).not.toBeNull()
    })

    it('should return the correct domain object when nullable fields are NULL', () => {
      const raw = { ...baseRaw, user_upload_id: null, deleted_at: null }

      const result = UserModelTranslator.toDomain(raw)

      checkResult(result, raw)
      expect(result.deletedAt).toBeNull()
      expect(result.userUploadId).toBeNull()
    })

    it('should propagate errors from ValueObject', () => {
      const rawInvalidUsername = { ...baseRaw, username: UserUsernameMother.invalid() }

      expect(() => UserModelTranslator.toDomain(rawInvalidUsername)).toThrow(UserDomainException.invalidUsername())
    })

    it('does not mutate the input raw model', () => {
      const raw = structuredClone(baseRaw)

      UserModelTranslator.toDomain(raw)

      expect(raw).toEqual(baseRaw)
    })
  })

  describe('toDatabase', () => {
    let userBuilder: UserTestBuilder

    const checkResult = (result: UserRawModelWithRelations, domain: User) => {
      expect(result.id).toBe(domain.id.value)
      expect(result.username).toBe(domain.username.value)
      expect(result.name).toBe(domain.name.value)
      expect(result.role).toBe(domain.role.value)

      if (domain.userUploadId === null) {
        expect(result.user_upload_id).toBeNull()
        expect(domain.userUploadId).toBeNull()
      } else {
        expect(result.user_upload_id).toBe(domain.userUploadId.value)
      }

      expect(result.created_at).toEqual(domain.createdAt)
      expect(result.updated_at).toEqual(domain.updatedAt)
      expect(result.deleted_at).toEqual(domain.deletedAt)
    }

    beforeEach(() => {
      userBuilder = new UserTestBuilder()
        .withId(IdentifierMother.valid())
        .withUsername(UserUsernameMother.valid())
        .withName(UserNameMother.valid())
        .withRoleUser(UserRole.sportsman())
        .withUploadId(IdentifierMother.valid())
        .withCreatedAt(now)
        .withUpdatedAt(now)
        .withDeletedAt(null)
    })

    it('should return the correct raw model when nullable fields is not NULL', () => {
      const user = userBuilder.withDeletedAt(now).build()

      const result = UserModelTranslator.toDatabase(user)

      checkResult(result, user)
      expect(result.deleted_at).toEqual(now)
      expect(result.user_upload_id).not.toBeNull()
    })

    it('should return the correct raw model when nullable fields are NULL', () => {
      const user = userBuilder.withUploadId(null).withDeletedAt(null).build()

      const result = UserModelTranslator.toDatabase(user)

      checkResult(result, user)
      expect(result.deleted_at).toBeNull()
      expect(result.user_upload_id).toBeNull()
    })

    it('does not mutate the input domain object', () => {
      const user = userBuilder.withDeletedAt(now).build()

      const snapshot = {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
        userUploadId: user.userUploadId,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        deletedAt: user.deletedAt,
      }

      UserModelTranslator.toDatabase(user)

      expect(user.id.equals(snapshot.id)).toBe(true)
      expect(user.username.equals(snapshot.username)).toBe(true)
      expect(user.name.equals(snapshot.name)).toBe(true)
      expect(user.role.equals(snapshot.role)).toBe(true)
      expect(user.userUploadId?.equals(snapshot.userUploadId)).toBe(true)
      expect(user.createdAt).toEqual(snapshot.createdAt)
      expect(user.updatedAt).toEqual(snapshot.updatedAt)
      expect(user.deletedAt).toEqual(snapshot.deletedAt)
    })
  })
})
