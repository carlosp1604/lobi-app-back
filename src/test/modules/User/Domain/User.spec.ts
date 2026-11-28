import { User } from '~/src/modules/User/Domain/User'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserTestBuilder } from '~/src/test/modules/User/Domain/UserTestBuilder'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'

describe('User', () => {
  describe('isActive', () => {
    it('should return true when user has not been deleted', () => {
      const user = new UserTestBuilder().withDeletedAt(null).build()

      expect(user.isActive()).toBe(true)
    })

    it('should return false when user has been deleted (soft delete)', () => {
      const user = new UserTestBuilder().withDeletedAt(new Date()).build()

      expect(user.isActive()).toBe(false)
    })
  })

  describe('create', () => {
    it('should initialize the User instance correctly', () => {
      const now = new Date('2025-01-02T03:04:05.000Z')
      const id = IdentifierMother.valid()
      const username = UserUsernameMother.valid()
      const name = UserNameMother.valid()
      const role = UserRole.sportsman()

      const user = User.create(id, username, name, role, now)

      expect(user.id.equals(id)).toBe(true)
      expect(user.username.equals(username)).toBe(true)
      expect(user.name.equals(name)).toBe(true)
      expect(user.role.equals(UserRole.sportsman())).toBe(true)
      expect(user.userUploadId).toBeNull()
      expect(user.createdAt).toEqual(now)
      expect(user.updatedAt).toEqual(now)
      expect(user.deletedAt).toBeNull()
    })
  })
})
